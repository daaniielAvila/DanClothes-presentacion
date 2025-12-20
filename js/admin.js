document.addEventListener('DOMContentLoaded', () => {
    fetchProducts();
    fetchOrders();
    setupFormListener();
});

async function fetchProducts() {
    try {
        const response = await fetch('/api/products');
        const products = await response.json();

        const tbody = document.querySelector('#products-table tbody');
        if (products.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No hay productos.</td></tr>';
            return;
        }

        tbody.innerHTML = products.map(p => `
            <tr>
                <td><img src="${p.image}" alt="${p.name}"></td>
                <td>${p.name}</td>
                <td>${p.category}</td>
                <td>€${p.price.toFixed(2)}</td>
                <td>${p.stock}</td>
                <td>
                    <button class="btn-admin btn-edit" data-id="${p.id}"><i class="fas fa-edit"></i></button>
                    <button class="btn-admin btn-delete" data-id="${p.id}" style="background:#e74c3c;margin-left:5px;"><i class="fas fa-trash"></i></button>
                </td>
            </tr>
        `).join('');

        tbody.querySelectorAll('.btn-delete').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const id = btn.getAttribute('data-id');
                if (confirm('¿Seguro que quieres borrar este producto?')) {
                    try {
                        const response = await fetch(`/api/products/${id}`, { method: 'DELETE' });
                        if (response.ok) {
                            alert('Producto borrado');
                            fetchProducts();
                        } else {
                            alert('Error al borrar producto');
                        }
                    } catch (err) {
                        alert('Error de conexión');
                    }
                }
            });
        });
        tbody.querySelectorAll('.btn-edit').forEach(btn => {
            btn.addEventListener('click', async (e) => {
                const id = btn.getAttribute('data-id');
                const prod = products.find(p => p.id == id);
                if (!prod) return alert('Producto no encontrado');
                const name = prompt('Nombre del producto:', prod.name);
                if (name === null) return;
                const description = prompt('Descripción:', prod.description || '');
                if (description === null) return;
                const price = prompt('Precio (€):', prod.price);
                if (price === null) return;
                const category = prompt('Categoría:', prod.category);
                if (category === null) return;
                const stock = prompt('Stock:', prod.stock);
                if (stock === null) return;
                try {
                    const response = await fetch(`/api/products/${id}`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ name, description, price, category, stock })
                    });
                    if (response.ok) {
                        alert('Producto actualizado');
                        fetchProducts();
                    } else {
                        alert('Error al actualizar producto');
                    }
                } catch (err) {
                    alert('Error de conexión');
                }
            });
        });

    } catch (error) {
        console.error('Error loading products:', error);
    }
}

async function fetchOrders() {
    try {
        const response = await fetch('/api/orders');
        const orders = await response.json();

        const tbody = document.querySelector('#orders-table tbody');
        if (orders.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;">No hay pedidos.</td></tr>';
            return;
        }


        tbody.innerHTML = orders.map(o => {
            const date = new Date(o.date).toLocaleDateString();
            const statusClass = o.status === 'Entregado' ? 'status-completed' : 'status-pending';
            const itemsHtml = o.items && o.items.length > 0
                ? o.items.map(item => `<div>${item.nombre} <span style='color:#888;'>(x${item.cantidad}, ${item.talla})</span></div>`).join('')
                : '<span style="color:#999;">Sin productos</span>';

            let direccionHtml = '';
            if (o.direccion_envio) {
                if (typeof o.direccion_envio === 'object') {
                    direccionHtml = `<div>${o.direccion_envio.calle || ''} ${o.direccion_envio.numero || ''}</div>` +
                        `<div>${o.direccion_envio.ciudad || ''}, ${o.direccion_envio.provincia || ''}</div>` +
                        `<div>${o.direccion_envio.cp || ''}</div>`;
                } else if (typeof o.direccion_envio === 'string') {
                    direccionHtml = `<div>${o.direccion_envio}</div>`;
                }
            } else {
                direccionHtml = '<span style="color:#999;">Sin dirección</span>';
            }

            const estados = ['Pendiente', 'Procesando', 'Enviado', 'Entregado', 'Cancelado'];
            const estadoSelect = `<select class='order-status-select' data-id='${o.id}'>` +
                estados.map(e => `<option value='${e}' ${o.status === e ? 'selected' : ''}>${e}</option>`).join('') +
                `</select>`;

            return `
                <tr>
                    <td>#${o.id}</td>
                    <td>
                        <div>${o.user_name}</div>
                        <small style="color:#999;">${o.user_email}</small>
                    </td>
                    <td>€${parseFloat(o.total).toFixed(2)}</td>
                    <td>${itemsHtml}</td>
                    <td>${direccionHtml}</td>
                    <td>${date}</td>
                    <td>${estadoSelect}</td>
                </tr>
            `;
        }).join('');

        tbody.querySelectorAll('.order-status-select').forEach(select => {
            select.addEventListener('change', async (e) => {
                const id = select.getAttribute('data-id');
                const estado = select.value;
                try {
                    const response = await fetch(`/api/orders/${id}/estado`, {
                        method: 'PUT',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ estado })
                    });
                    if (response.ok) {
                        alert('Estado actualizado');
                        fetchOrders();
                    } else {
                        alert('Error al actualizar estado');
                    }
                } catch (err) {
                    alert('Error de conexión');
                }
            });
        });
    } catch (error) {
        console.error('Error loading orders:', error);
    }
}

function setupFormListener() {
    const form = document.getElementById('add-product-form');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const btn = form.querySelector('button');
        const originalText = btn.textContent;
        btn.textContent = 'Subiendo...';
        btn.disabled = true;

        const formData = new FormData();
        formData.append('name', document.getElementById('prod-name').value);
        formData.append('description', document.getElementById('prod-desc').value);
        formData.append('price', document.getElementById('prod-price').value);
        formData.append('category', document.getElementById('prod-category').value);
        formData.append('stock', document.getElementById('prod-stock').value);
        formData.append('image', document.getElementById('prod-image').files[0]);

        try {
            const response = await fetch('/api/products', {
                method: 'POST',
                body: formData
            });

            if (response.ok) {
                alert('Producto agregado correctamente');
                form.reset();
                fetchProducts();
            } else {
                const data = await response.json();
                alert(data.message || 'Error al agregar producto');
            }
        } catch (error) {
            console.error(error);
            alert('Error de conexión');
        } finally {
            btn.textContent = originalText;
            btn.disabled = false;
        }
    });
}
