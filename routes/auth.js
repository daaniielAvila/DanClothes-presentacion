const express = require('express');
const router = express.Router();
const bcrypt = require('bcrypt');
const db = require('../db');
const { sendEmail } = require('../utils/email');

router.post('/register', async (req, res) => {
    const { nombre_completo, email, password } = req.body;

    if (!nombre_completo || !email || !password) {
        return res.status(400).json({ message: 'Todos los campos son obligatorios' });
    }

    try {
        const [existingUsers] = await db.query('SELECT * FROM Usuarios WHERE correo = ?', [email]);
        if (existingUsers.length > 0) {
            return res.status(400).json({ message: 'El correo ya está registrado' });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const [result] = await db.query(
            'INSERT INTO Usuarios (nombre_completo, correo, contraseña_hash) VALUES (?, ?, ?)',
            [nombre_completo, email, hashedPassword]
        );

        // Send Welcome Email
        const html = `
            <div style="font-family: Arial, sans-serif; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
                <div style="text-align: center; margin-bottom: 20px;">
                    <h1 style="color: #111;">Dan<span style="color: #c9a227;">Clothes</span>.</h1>
                </div>
                <h2 style="color: #111;">¡Hola, ${nombre_completo}!</h2>
                <p>Gracias por unirte a nuestra comunidad. Estamos encantados de tenerte con nosotros.</p>
                <p>En DanClothes encontrarás la moda más exclusiva y premium diseñada para ti.</p>
                <div style="margin: 30px 0; text-align: center;">
                    <a href="http://localhost:3000" style="background-color: #111; color: #fff; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold;">Ir a la tienda</a>
                </div>
                <p>Si tienes alguna pregunta, no dudes en contactarnos respondiendo a este correo.</p>
                <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
                <p style="font-size: 12px; color: #999; text-align: center;">© 2025 DanClothes. Todos los derechos reservados.</p>
            </div>
        `;

        sendEmail(email, '¡Bienvenido a DanClothes!', html).catch(err => console.error('Failed to send welcome email', err));

        res.status(201).json({ message: 'Usuario registrado exitosamente', userId: result.insertId });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error en el servidor' });
    }
});

router.post('/login', async (req, res) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return res.status(400).json({ message: 'Todos los campos son obligatorios' });
    }

    try {
        const [users] = await db.query('SELECT * FROM Usuarios WHERE correo = ?', [email]);
        if (users.length === 0) {
            return res.status(400).json({ message: 'Credenciales inválidas' });
        }

        const user = users[0];

        const validPassword = await bcrypt.compare(password, user.contraseña_hash);
        if (!validPassword) {
            return res.status(400).json({ message: 'Credenciales inválidas' });
        }

        const [subscriptions] = await db.query(
            "SELECT tipo_plan FROM Suscripciones WHERE id_usuario = ? AND estado = 'activa' ORDER BY fecha_fin DESC LIMIT 1",
            [user.id]
        );

        const activeSubscription = subscriptions.length > 0 ? subscriptions[0].tipo_plan : null;

        const userInfo = {
            id: user.id,
            name: user.nombre_completo,
            email: user.correo,
            subscription: activeSubscription,
            address: {
                street: user.direccion_calle,
                city: user.direccion_ciudad,
                zip: user.direccion_cp,
                country: user.direccion_pais
            },
            phone: user.telefono
        };

        res.json({ message: 'Login exitoso', user: userInfo });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error en el servidor' });
    }
});

router.put('/update-profile', async (req, res) => {
    const { id, address, phone } = req.body;

    if (!id) {
        return res.status(400).json({ message: 'ID de usuario requerido' });
    }

    try {
        await db.query(
            `UPDATE Usuarios SET 
            telefono = ?, 
            direccion_calle = ?, 
            direccion_ciudad = ?, 
            direccion_cp = ?, 
            direccion_pais = ? 
            WHERE id = ?`,
            [phone, address.street, address.city, address.zip, address.country, id]
        );

        res.json({ message: 'Perfil actualizado correctamente' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al actualizar perfil' });
    }
});

router.post('/subscribe', async (req, res) => {
    const { userId, planName, price } = req.body;

    if (!userId || !planName || !price) {
        return res.status(400).json({ message: 'Datos incompletos' });
    }

    const startDate = new Date();
    const endDate = new Date();
    endDate.setMonth(endDate.getMonth() + 1);

    try {
        await db.query(
            'INSERT INTO Suscripciones (id_usuario, tipo_plan, precio, fecha_inicio, fecha_fin, estado) VALUES (?, ?, ?, ?, ?, ?)',
            [userId, planName, price, startDate, endDate, 'activa']
        );

        res.json({ message: 'Suscripción creada exitosamente' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Error al crear suscripción' });
    }
});

module.exports = router;
