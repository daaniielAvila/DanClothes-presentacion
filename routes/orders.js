const express = require('express');
const router = express.Router();
const db = require('../db');
const { sendEmail } = require('../utils/email');

router.get('/user/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [orders] = await db.query(`
            SELECT 
                p.id, 
                p.importe_total as total, 
                p.estado as status, 
                p.creado_en as date,
                p.direccion_envio
            FROM Pedidos p
            WHERE p.id_usuario = ?
            ORDER BY p.creado_en DESC
        `, [id]);

        for (let order of orders) {
            if (order.direccion_envio && typeof order.direccion_envio === 'string') {
                try {
                    order.direccion_envio = JSON.parse(order.direccion_envio);
                } catch (e) { }
            }
            const [items] = await db.query(`
                SELECT 
                    pa.cantidad, 
                    pa.talla,
                    pr.nombre
                FROM Pedido_Articulos pa
                JOIN Productos pr ON pa.id_producto = pr.id
                WHERE pa.id_pedido = ?
            `, [order.id]);
            order.items = items;
        }
        res.json(orders);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al obtener pedidos del usuario' });
    }
});

router.put('/:id/estado', async (req, res) => {
    const { id } = req.params;
    const { estado } = req.body;
    if (!estado) return res.status(400).json({ message: 'Estado requerido' });
    try {
        const [result] = await db.query('UPDATE Pedidos SET estado = ? WHERE id = ?', [estado, id]);
        if (result.affectedRows > 0) {
            res.json({ message: 'Estado actualizado' });
        } else {
            res.status(404).json({ message: 'Pedido no encontrado' });
        }
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al actualizar estado' });
    }
});

router.get('/', async (req, res) => {
    try {
        const [orders] = await db.query(`
            SELECT 
                p.id, 
                p.importe_total as total, 
                p.estado as status, 
                p.creado_en as date,
                p.direccion_envio,
                u.nombre_completo as user_name,
                u.correo as user_email
            FROM Pedidos p
            JOIN Usuarios u ON p.id_usuario = u.id
            ORDER BY p.creado_en DESC
        `);

        for (let order of orders) {
            if (order.direccion_envio && typeof order.direccion_envio === 'string') {
                try {
                    order.direccion_envio = JSON.parse(order.direccion_envio);
                } catch (e) {
                }
            }
            const [items] = await db.query(`
                SELECT 
                    pa.cantidad, 
                    pa.talla,
                    pr.nombre
                FROM Pedido_Articulos pa
                JOIN Productos pr ON pa.id_producto = pr.id
                WHERE pa.id_pedido = ?
            `, [order.id]);
            order.items = items;
        }
        res.json(orders);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al obtener pedidos' });
    }
});

router.post('/', async (req, res) => {
    const { id_usuario, direccion_envio, importe_total, items } = req.body;

    if (!id_usuario || !direccion_envio || !importe_total || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ message: 'Datos de pedido incompletos' });
    }

    let conn;
    try {
        conn = await db.getConnection();
        await conn.beginTransaction();
        const [pedidoResult] = await conn.query(
            'INSERT INTO Pedidos (id_usuario, importe_total, direccion_envio) VALUES (?, ?, ?)',
            [id_usuario, importe_total, JSON.stringify(direccion_envio)]
        );
        const pedidoId = pedidoResult.insertId;

        for (const item of items) {
            const { id_producto, cantidad, talla, precio_compra } = item;

            const [stockResult] = await conn.query('SELECT cantidad_stock FROM Productos WHERE id = ? FOR UPDATE', [id_producto]);

            if (stockResult.length === 0) {
                throw new Error(`Producto con ID ${id_producto} no encontrado`);
            }

            const currentStock = stockResult[0].cantidad_stock;

            if (currentStock < cantidad) {
                throw new Error(`Stock insuficiente para el producto ID ${id_producto}`);
            }

            await conn.query(
                'INSERT INTO Pedido_Articulos (id_pedido, id_producto, cantidad, talla, precio_compra) VALUES (?, ?, ?, ?, ?)',
                [pedidoId, id_producto, cantidad, talla, precio_compra]
            );

            await conn.query('UPDATE Productos SET cantidad_stock = cantidad_stock - ? WHERE id = ?', [cantidad, id_producto]);
        }

        await conn.commit();

        // --- ENVIAR CORREO DE CONFIRMACIÓN ---
        try {
            const [userRows] = await db.query('SELECT nombre_completo, correo FROM Usuarios WHERE id = ?', [id_usuario]);

            if (userRows.length > 0) {
                const user = userRows[0];
                const productIds = items.map(i => i.id_producto);

                if (productIds.length > 0) {
                    const [prods] = await db.query('SELECT id, nombre, imagen_url FROM Productos WHERE id IN (?)', [productIds]);
                    const prodMap = {};
                    prods.forEach(p => prodMap[p.id] = p);

                    const itemsHtml = items.map(item => {
                        const product = prodMap[item.id_producto] || { nombre: 'Producto', imagen_url: '' };
                        return `
                            <div style="display: flex; align-items: center; border-bottom: 1px solid #eee; padding: 10px 0;">
                                <img src="http://localhost:3000${product.imagen_url}" alt="${product.nombre}" style="width: 50px; height: 50px; object-fit: cover; border-radius: 5px; margin-right: 15px;">
                                <div>
                                    <h4 style="margin: 0; color: #333;">${product.nombre}</h4>
                                    <p style="margin: 0; font-size: 14px; color: #777;">Talla: ${item.talla} | Cantidad: ${item.cantidad}</p>
                                    <p style="margin: 0; font-weight: bold; color: #333;">${item.precio_compra.toFixed(2)}€</p>
                                </div>
                            </div>
                        `;
                    }).join('');

                    const emailHtml = `
                        <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
                            <div style="text-align: center; margin-bottom: 20px;">
                                <h1 style="color: #111;">Dan<span style="color: #c9a227;">Clothes</span>.</h1>
                            </div>
                            <h2 style="color: #111;">¡Gracias por tu compra, ${user.nombre_completo}!</h2>
                            <p>Tu pedido <strong>#${pedidoId}</strong> ha sido confirmado exitosamente.</p>
                            <h3 style="border-bottom: 2px solid #111; padding-bottom: 10px; margin-top: 30px;">Resumen del Pedido</h3>
                            <div style="margin-bottom: 20px;">${itemsHtml}</div>
                            <div style="text-align: right; margin-top: 20px; font-size: 18px;"><strong>Total: ${importe_total.toFixed(2)}€</strong></div>
                            <div style="margin-top: 30px; background: #f9f9f9; padding: 15px; border-radius: 5px;">
                                <h4 style="margin-top: 0;">Dirección de Envío:</h4>
                                <p style="margin: 0; color: #555;">${direccion_envio.direccion}<br>${direccion_envio.ciudad}, ${direccion_envio.cp}<br>${direccion_envio.pais}</p>
                            </div>
                            <div style="margin: 30px 0; text-align: center;">
                                <a href="http://localhost:3000" style="background-color: #111; color: #fff; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold;">Ver mis pedidos</a>
                            </div>
                            <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                            <p style="font-size: 12px; color: #999; text-align: center;">© 2025 DanClothes. Todos los derechos reservados.</p>
                        </div>
                    `;

                    sendEmail(user.correo, `Confirmación de Pedido #${pedidoId}`, emailHtml).catch(err => console.error('Error email pedido:', err));
                }
            }
        } catch (emailErr) {
            console.error('Error post-pedido email:', emailErr);
        }

        res.status(201).json({ message: 'Pedido creado correctamente', pedidoId });
    } catch (error) {
        if (conn) await conn.rollback();
        console.error('Error al crear pedido:', error);
        res.status(500).json({ message: error.message || 'Error al crear el pedido' });
    } finally {
        if (conn) conn.release();
    }
});

module.exports = router;
