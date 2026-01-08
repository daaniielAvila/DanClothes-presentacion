async function loadDesigns() {
    try {
        const response = await fetch('http://localhost:3000/api/community/designs');
        if (response.ok) {
            const designs = await response.json();
            if (designs.length > 0) {
                designs.forEach(d => {
                    if (!communityDesigns.find(cd => cd.id === d.id)) {
                        communityDesigns.unshift(d);
                    }
                });
            }
            renderCommunity(communityDesigns);
        }
    } catch (error) {
        console.error('Error fetching designs:', error);
    }
}
AOS.init({
    once: true,
    offset: 100,
    duration: 800,
    easing: 'ease-out-cubic',
});

const swalToast = (icon, title) =>
    Swal.fire({
        toast: true,
        position: 'top-end',
        icon,
        title,
        showConfirmButton: false,
        timer: 2200,
        timerProgressBar: true
    });

const swalAlert = (icon, title, text = '') =>
    Swal.fire({
        icon,
        title,
        text,
        confirmButtonColor: '#111',
        confirmButtonText: 'Entendido'
    });

let products = [];

const communityDesigns = [

];

let cart = JSON.parse(localStorage.getItem('cart')) || [];

const productsGrid = document.getElementById('products-grid');
const communityGrid = document.getElementById('community-grid');
const searchInput = document.getElementById('search-input');
const filterCategory = document.getElementById('filter-category');
const filterPrice = document.getElementById('filter-price');
const cartCountElement = document.querySelector('.cart-count');
const cartModal = document.getElementById('cart-modal');
const cartItemsContainer = document.getElementById('cart-items');
const cartTotalPrice = document.getElementById('cart-total-price');
const loginModal = document.getElementById('login-modal');

document.addEventListener('DOMContentLoaded', async () => {
    await fetchProducts();
    renderCommunity(communityDesigns);
    updateCartUI();
    setupEventListeners();

    loadDesigns();
});

async function fetchProducts() {
    try {
        const response = await fetch('/api/products');
        if (response.ok) {
            products = await response.json();
            renderProducts(products);
        } else {
            console.error('Failed to load products');
        }
    } catch (error) {
        console.error('Error fetching products:', error);
    }
}


function renderProducts(items) {
    if (!productsGrid) return;
    productsGrid.innerHTML = items.map(product => {
        const isOutOfStock = product.stock <= 0;
        const cardClass = isOutOfStock ? 'product-card out-of-stock' : 'product-card';
        const clickAction = isOutOfStock ? '' : `onclick="openProductModal(${product.id})"`;
        const buttonHtml = isOutOfStock
            ? `<span class="out-of-stock-label">Agotado</span>`
            : `<button class="btn btn-primary" style="padding: 8px 20px; font-size: 0.8rem;">Ver Detalles</button>`;

        return `
        <div class="${cardClass}" data-aos="fade-up" ${clickAction}>
            <div class="product-image">
                <img src="${product.image}" alt="${product.name}">
                <div class="product-overlay">
                    ${buttonHtml}
                </div>
            </div>
            <div class="product-info">
                <div class="product-cat">${product.category}</div>
                <h3>${product.name}</h3>
                <div class="product-price">€${product.price}</div>
            </div>
        </div>
    `}).join('');
}

let wishlist = JSON.parse(localStorage.getItem('wishlist')) || [];

function isInWishlist(id) {
    return wishlist.some(item => item.id === id);
}

window.toggleWishlist = (id) => {
    const product = products.find(p => p.id === id);
    if (!product) return;

    if (isInWishlist(id)) {
        wishlist = wishlist.filter(item => item.id !== id);
        swalToast('info', `${product.name} eliminado de la lista de deseos`);
    } else {
        wishlist.push(product);
        swalToast('success', `${product.name} añadido a la lista de deseos`);
    }
    localStorage.setItem('wishlist', JSON.stringify(wishlist));
    updateWishlistUI();
    renderProducts(products);
};

function updateWishlistUI() {
    const wishlistCount = document.querySelector('.wishlist-count');
    if (wishlistCount) wishlistCount.textContent = wishlist.length;

    const wishlistItems = document.getElementById('wishlist-items');
    if (wishlistItems) {
        if (wishlist.length === 0) {
            wishlistItems.innerHTML = '<p class="empty-cart-msg">Tu lista de deseos está vacía</p>';
        } else {
            wishlistItems.innerHTML = wishlist.map((item, index) => `
                <div class="cart-item">
                    <div class="cart-item-info">
                        <h4>${item.name}</h4>
                        <span class="cart-item-price">${item.price}€</span>
                    </div>
                    <button class="btn btn-sm btn-primary" onclick="openProductModal(${item.id})">Ver</button>
                </div>
            `).join('');
        }
    }
}

function renderCommunity(items) {
    if (!communityGrid) return;
    communityGrid.innerHTML = items.map(item => {
        const currentVotes = item.votes ?? 0;
        return `
        <div class="community-card" data-aos="zoom-in">
            <div class="community-img">
                <img src="${item.image}" alt="Design by ${item.user}">
            </div>
            <div class="community-info">
                <span>@${item.user}</span>
                <button class="vote-btn" data-id="${item.id}" data-votes="${currentVotes}" onclick="voteDesign(event)">
                    <i class="far fa-heart"></i> ${currentVotes}
                </button>
            </div>
        </div>
        `;
    }).join('');
}

function filterProducts() {
    if (!productsGrid) return;
    const searchTerm = searchInput.value.toLowerCase();
    const category = filterCategory.value;
    const priceRange = filterPrice.value;

    const filtered = products.filter(product => {
        const matchesSearch = product.name.toLowerCase().includes(searchTerm);
        const matchesCategory = category === 'all' || product.category === category;
        let matchesPrice = true;
        if (document.getElementById('checkout-form')) {
            document.getElementById('checkout-form').addEventListener('submit', async (e) => {
                e.preventDefault();
                const name = document.getElementById('checkout-name').value;
                const address = document.getElementById('checkout-address').value;
                const city = document.getElementById('checkout-city').value;
                const zip = document.getElementById('checkout-zip').value;
                const currentUser = JSON.parse(localStorage.getItem('currentUser'));
                if (!currentUser || !currentUser.id) {
                    swalAlert('warning', 'Debes iniciar sesión para realizar el pedido.');
                    return;
                }
                const direccion_envio = {
                    nombre: name,
                    direccion: address,
                    ciudad: city,
                    cp: zip,
                    pais: 'España'
                };
                const items = cart.map(item => ({
                    id_producto: item.id,
                    cantidad: 1,
                    talla: item.size || 'M',
                    precio_compra: item.price
                }));
                const importe_total = items.reduce((acc, item) => acc + item.precio_compra * item.cantidad, 0);
                try {
                    const response = await fetch('http://localhost:3000/api/orders', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            id_usuario: currentUser.id,
                            direccion_envio,
                            importe_total,
                            items
                        })
                    });
                    const data = await response.json();
                    if (response.ok) {
                        swalAlert('success', '¡Pedido realizado con éxito!');
                        cart = [];
                        saveCart();
                        updateCartUI();
                        document.getElementById('checkout-modal').classList.remove('active');
                    } else {
                        swalAlert('error', data.message || 'Error al procesar el pedido');
                    }
                } catch (error) {
                    console.error('Error al enviar pedido:', error);
                    swalAlert('error', 'Error de conexión con el servidor');
                }
            });
        }

        if (priceRange === 'low') matchesPrice = product.price < 50;
        else if (priceRange === 'mid') matchesPrice = product.price >= 50 && product.price <= 100;
        else if (priceRange === 'high') matchesPrice = product.price > 100;

        return matchesSearch && matchesCategory && matchesPrice;
    });

    renderProducts(filtered);
}

let selectedSize = null;
let currentProduct = null;

window.openProductModal = (id) => {
    currentProduct = products.find(p => p.id === id);
    if (!currentProduct) return;
    if (currentProduct.stock <= 0) {
        swalToast('error', 'Este producto está agotado');
        return;
    }

    const modal = document.getElementById('product-modal');
    document.getElementById('modal-img').src = currentProduct.image;
    document.getElementById('modal-title').textContent = currentProduct.name;
    document.getElementById('modal-cat').textContent = currentProduct.category;
    document.getElementById('modal-price').textContent = `${currentProduct.price}€`;
    document.getElementById('modal-desc').textContent = currentProduct.description || `Este es un producto exclusivo de nuestra colección ${currentProduct.category}. Fabricado con los mejores materiales para garantizar confort y durabilidad.`;

    selectedSize = null;
    document.querySelectorAll('.size-btn').forEach(btn => btn.classList.remove('selected'));

    const relatedGrid = document.getElementById('related-grid');
    if (relatedGrid) {
        const related = products.filter(p => p.category === currentProduct.category && p.id !== currentProduct.id).slice(0, 3);
        relatedGrid.innerHTML = related.map(p => `
            <div class="related-card" onclick="openProductModal(${p.id})">
                <img src="${p.image}" alt="${p.name}">
                <h4>${p.name}</h4>
            </div>
        `).join('');
    }

    modal.classList.add('active');
};

document.getElementById('close-product')?.addEventListener('click', () => {
    document.getElementById('product-modal').classList.remove('active');
});

document.querySelectorAll('.size-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.size-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedSize = btn.dataset.size;
    });
});

document.getElementById('modal-add-to-cart')?.addEventListener('click', () => {
    if (!selectedSize) {
        swalAlert('warning', 'Por favor, selecciona una talla.');
        return;
    }
    addToCart(currentProduct, selectedSize);
    document.getElementById('product-modal').classList.remove('active');
});

setTimeout(() => {
    if (!sessionStorage.getItem('newsletterShown')) {
        const newsletterModal = document.getElementById('newsletter-modal');
        if (newsletterModal) newsletterModal.classList.add('active');
    }
}, 5000);

document.getElementById('close-newsletter')?.addEventListener('click', () => {
    document.getElementById('newsletter-modal').classList.remove('active');
    sessionStorage.setItem('newsletterShown', 'true');
});

document.getElementById('no-thanks')?.addEventListener('click', () => {
    document.getElementById('newsletter-modal').classList.remove('active');
    sessionStorage.setItem('newsletterShown', 'true');
});

document.getElementById('newsletter-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    swalToast('success', '¡Gracias por suscribirte! Tu código es WELCOME10');
    document.getElementById('newsletter-modal').classList.remove('active');
    sessionStorage.setItem('newsletterShown', 'true');
});

window.addToCart = (product, size = 'M') => {
    if (product) {
        cart.push({ ...product, size });
        saveCart();
        updateCartUI();
        swalToast('success', `${product.name} (Talla: ${size}) añadido al carrito`);
    }
};

window.removeFromCart = (index) => {
    cart.splice(index, 1);
    saveCart();
    updateCartUI();
};

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
}

function updateCartUI() {
    const cartCountElement = document.querySelector('.cart-count');
    if (cartCountElement) cartCountElement.textContent = cart.length;

    const cartItemsContainer = document.getElementById('cart-items');
    const cartTotalPrice = document.getElementById('cart-total-price');

    if (cartItemsContainer) {
        if (cart.length === 0) {
            cartItemsContainer.innerHTML = '<p class="empty-cart-msg">Tu carrito está vacío</p>';
            if (cartTotalPrice) cartTotalPrice.textContent = '0.00€';
        } else {
            let total = 0;
            cartItemsContainer.innerHTML = cart.map((item, index) => {
                total += item.price;
                return `
                    <div class="cart-item">
                        <div class="cart-item-image">
                            <img src="${item.image}" alt="${item.name}">
                        </div>
                        <div class="cart-item-details">
                            <div class="cart-item-info">
                                <span class="cart-item-category">${item.category}</span>
                                <h4>${item.name}</h4>
                                <span style="font-size: 0.8em; color: var(--text-muted);">Talla: ${item.size}</span>
                            </div>
                            <div class="cart-item-price">${item.price.toFixed(2)}€</div>
                        </div>
                        <div class="cart-item-actions">
                            <button class="remove-item" onclick="removeFromCart(${index})">
                                <i class="fas fa-trash"></i> Eliminar
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
            if (cartTotalPrice) cartTotalPrice.textContent = `${total.toFixed(2)}€`;
        }
    }
}

window.voteDesign = async (event) => {
    const btn = event?.currentTarget || event;
    if (!btn || btn.classList.contains('voted')) return;

    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
    if (!currentUser || !currentUser.id) {
        swalAlert('warning', 'Debes iniciar sesión para votar.');
        return;
    }

    const designId = btn.getAttribute('data-id');
    const currentVotes = parseInt(btn.getAttribute('data-votes') || '0', 10);

    try {
        const response = await fetch(`http://localhost:3000/api/community/designs/${designId}/vote`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ userId: currentUser.id })
        });

        let newVotes = currentVotes + 1;

        if (response.ok) {
            const data = await response.json();
            if (data && typeof data.votes === 'number') {
                newVotes = data.votes;
            }
        } else {
            const data = await response.json().catch(() => ({}));
            swalAlert('warning', data.message || 'No se pudo registrar tu voto.');
            return;
        }

        btn.classList.add('voted');
        btn.innerHTML = `<i class="fas fa-heart"></i> ${newVotes}`;
        btn.setAttribute('data-votes', newVotes);

        const design = communityDesigns.find(d => String(d.id) === String(designId));
        if (design) design.votes = newVotes;
    } catch (error) {
        console.error('Error voting design:', error);
        swalAlert('error', 'No se pudo registrar tu voto. Intenta de nuevo.');
    }
};

function setupEventListeners() {
    if (searchInput) searchInput.addEventListener('input', filterProducts);
    if (filterCategory) filterCategory.addEventListener('change', filterProducts);
    if (filterPrice) filterPrice.addEventListener('change', filterProducts);

    if (document.getElementById('cart-toggle')) {
        document.getElementById('cart-toggle').addEventListener('click', (e) => {
            e.preventDefault();
            cartModal.classList.add('active');
        });
    }

    if (document.getElementById('close-cart')) {
        document.getElementById('close-cart').addEventListener('click', () => {
            cartModal.classList.remove('active');
        });
    }

    let currentUser = JSON.parse(localStorage.getItem('currentUser'));
    const loginModal = document.getElementById('login-modal');
    const profileModal = document.getElementById('profile-modal');

    function checkLoginState() {
        const profileName = document.getElementById('profile-name');
        if (currentUser && profileName) {
            profileName.textContent = currentUser.name;
        }
    }

    checkLoginState();

    if (document.getElementById('login-toggle')) {
        document.getElementById('login-toggle').addEventListener('click', (e) => {
            e.preventDefault();
            if (currentUser) {
                if (profileModal) profileModal.classList.add('active');
            } else {
                if (loginModal) loginModal.classList.add('active');
            }
        });
    }

    if (document.getElementById('close-login')) {
        document.getElementById('close-login').addEventListener('click', () => {
            if (loginModal) loginModal.classList.remove('active');
        });
    }

    if (document.getElementById('close-profile')) {
        document.getElementById('close-profile').addEventListener('click', () => {
            if (profileModal) {
                profileModal.classList.remove('active');
                const ordersSection = document.getElementById('orders-section');
                const profileActions = document.querySelector('.profile-actions');
                if (ordersSection) ordersSection.style.display = 'none';
                if (profileActions) profileActions.style.display = 'block';
            }
        });
    }

    const authTabs = document.querySelectorAll('.auth-tab');
    if (authTabs.length > 0) {
        authTabs.forEach(tab => {
            tab.addEventListener('click', () => {
                authTabs.forEach(t => t.classList.remove('active'));
                tab.classList.add('active');

                document.querySelectorAll('.auth-form').forEach(form => form.classList.remove('active'));
                const target = document.getElementById(tab.dataset.target);
                if (target) target.classList.add('active');
            });
        });
    }

    if (document.getElementById('login-form')) {
        document.getElementById('login-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const emailInput = document.getElementById('login-email');
            const passwordInput = document.querySelector('#login-form input[type="password"]');

            const email = emailInput ? emailInput.value : '';
            const password = passwordInput ? passwordInput.value : '';

            try {
                const response = await fetch('http://localhost:3000/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ email, password })
                });

                const data = await response.json();

                if (response.ok) {
                    currentUser = data.user;
                    localStorage.setItem('currentUser', JSON.stringify(currentUser));
                    checkLoginState();
                    if (loginModal) loginModal.classList.remove('active');
                    swalToast('success', `¡Bienvenido de nuevo, ${currentUser.name}!`);
                } else {
                    swalAlert('error', data.message || 'Error al iniciar sesión');
                }
            } catch (error) {
                console.error('Error:', error);
                swalAlert('error', 'Error de conexión con el servidor');
            }
        });
    }

    if (document.getElementById('register-form')) {
        document.getElementById('register-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const nameInput = document.getElementById('register-name');
            const emailInput = document.getElementById('register-email');
            const passwordInput = document.querySelector('#register-form input[type="password"]');

            const name = nameInput ? nameInput.value : '';
            const email = emailInput ? emailInput.value : '';
            const password = passwordInput ? passwordInput.value : '';

            const termsCheckbox = document.getElementById('register-terms');
            if (termsCheckbox && !termsCheckbox.checked) {
                swalAlert('warning', 'Debes aceptar los términos y condiciones para registrarte.');
                return;
            }

            try {
                const response = await fetch('http://localhost:3000/api/auth/register', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ nombre_completo: name, email, password })
                });

                const data = await response.json();

                if (response.ok) {
                    swalToast('success', '¡Registro exitoso! Por favor inicia sesión.');
                    const loginTab = document.querySelector('.auth-tab[data-target="login-form"]');
                    if (loginTab) loginTab.click();
                } else {
                    swalAlert('error', data.message || 'Error al registrarse');
                }
            } catch (error) {
                console.error('Error:', error);
                swalAlert('error', 'Error de conexión con el servidor');
            }
        });
    }

    if (document.getElementById('logout-btn')) {
        document.getElementById('logout-btn').addEventListener('click', () => {
            currentUser = null;
            localStorage.removeItem('currentUser');
            if (profileModal) profileModal.classList.remove('active');
            swalToast('info', 'Has cerrado sesión correctamente.');
        });
    }

    const mockOrders = [
        { id: 'ORD-001', date: '01/12/2025', total: 125.00, status: 'Entregado', items: ['Camiseta Premium', 'Sneakers Urban'] },
        { id: 'ORD-002', date: '15/11/2025', total: 89.00, status: 'En camino', items: ['Vestido Velvet'] },
        { id: 'ORD-003', date: '10/10/2025', total: 45.00, status: 'Entregado', items: ['Camiseta Premium'] }
    ];

    if (document.getElementById('view-orders-btn')) {
        document.getElementById('view-orders-btn').addEventListener('click', async () => {
            document.querySelector('.profile-actions').style.display = 'none';
            const ordersSection = document.getElementById('orders-section');
            const ordersList = document.getElementById('orders-list');

            let userOrders = [];
            if (currentUser && currentUser.id) {
                try {
                    const response = await fetch(`/api/orders/user/${currentUser.id}`);
                    if (response.ok) {
                        userOrders = await response.json();
                    }
                } catch (err) {
                    console.error('Error al obtener pedidos del usuario:', err);
                }
            }

            if (userOrders.length === 0) {
                ordersList.innerHTML = '<div style="text-align:center;color:#999;">No tienes pedidos realizados.</div>';
            } else {
                ordersList.innerHTML = userOrders.map(order => {
                    const date = new Date(order.date).toLocaleDateString();
                    const items = order.items && order.items.length > 0
                        ? order.items.map(item => `${item.nombre} (x${item.cantidad}, ${item.talla})`).join(', ')
                        : 'Sin productos';
                    return `
                        <div class="order-card" style="background: rgba(255,255,255,0.05); padding: 15px; border-radius: 8px; margin-bottom: 10px; border: 1px solid var(--border-color);">
                            <div style="display: flex; justify-content: space-between; margin-bottom: 5px;">
                                <span style="font-weight: bold; color: var(--accent-color);">#${order.id}</span>
                                <span style="font-size: 0.9rem; color: var(--text-muted);">${date}</span>
                            </div>
                            <div style="margin-bottom: 5px;">
                                <span style="color: var(--text-color);">${items}</span>
                            </div>
                            <div style="display: flex; justify-content: space-between; align-items: center;">
                                <span style="font-weight: bold;">€${parseFloat(order.total).toFixed(2)}</span>
                                <span style="font-size: 0.8rem; padding: 2px 8px; border-radius: 10px; background: ${order.status === 'Entregado' ? 'rgba(40, 167, 69, 0.2)' : 'rgba(255, 193, 7, 0.2)'}; color: ${order.status === 'Entregado' ? '#28a745' : '#ffc107'};">${order.status}</span>
                            </div>
                        </div>
                    `;
                }).join('');
            }
            ordersSection.style.display = 'block';
        });
    }

    if (document.getElementById('edit-address-btn')) {
        document.getElementById('edit-address-btn').addEventListener('click', () => {
            document.querySelector('.profile-actions').style.display = 'none';
            const addressSection = document.getElementById('address-section');
            addressSection.style.display = 'block';

            if (currentUser) {
                if (currentUser.address) {
                    document.getElementById('addr-street').value = currentUser.address.street || '';
                    document.getElementById('addr-city').value = currentUser.address.city || '';
                    document.getElementById('addr-zip').value = currentUser.address.zip || '';
                    document.getElementById('addr-country').value = currentUser.address.country || 'España';
                }
                document.getElementById('addr-phone').value = currentUser.phone || '';
            }
        });
    }

    if (document.getElementById('address-form')) {
        document.getElementById('address-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!currentUser) return;

            const phone = document.getElementById('addr-phone').value;
            const newAddress = {
                street: document.getElementById('addr-street').value,
                city: document.getElementById('addr-city').value,
                zip: document.getElementById('addr-zip').value,
                country: document.getElementById('addr-country').value
            };

            try {
                const response = await fetch('http://localhost:3000/api/auth/update-profile', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        id: currentUser.id,
                        phone: phone,
                        address: newAddress
                    })
                });

                if (response.ok) {
                    currentUser.address = newAddress;
                    currentUser.phone = phone;
                    localStorage.setItem('currentUser', JSON.stringify(currentUser));

                    swalToast('success', 'Perfil actualizado correctamente.');

                    document.getElementById('address-section').style.display = 'none';
                    document.querySelector('.profile-actions').style.display = 'block';
                } else {
                    const data = await response.json();
                    swalAlert('error', data.message || 'Error al actualizar perfil');
                }
            } catch (error) {
                console.error('Error:', error);
                swalAlert('error', 'Error de conexión con el servidor');
            }
        });
    }

    document.querySelectorAll('.back-to-profile-main').forEach(btn => {
        btn.addEventListener('click', () => {
            document.getElementById('orders-section').style.display = 'none';
            document.getElementById('address-section').style.display = 'none';
            document.querySelector('.profile-actions').style.display = 'block';
        });
    });

    const checkoutBtn = document.getElementById('checkout-btn');
    const checkoutModal = document.getElementById('checkout-modal');
    const closeCheckout = document.getElementById('close-checkout');
    const checkoutForm = document.getElementById('checkout-form');

    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', () => {
            if (cart.length === 0) {
                swalAlert('warning', 'Tu carrito está vacío.');
                return;
            }
            if (!currentUser) {
                swalAlert('warning', 'Debes iniciar sesión para comprar.');
                cartModal.classList.remove('active');
                loginModal.classList.add('active');
                return;
            }

            cartModal.classList.remove('active');
            checkoutModal.classList.add('active');

            const itemsList = document.getElementById('checkout-items-list');
            let total = 0;
            itemsList.innerHTML = cart.map(item => {
                total += item.price;
                return `
                    <div class="checkout-item-mini">
                        <span>${item.name} (x1)</span>
                        <span>${item.price.toFixed(2)}€</span>
                    </div>
                `;
            }).join('');
            document.getElementById('checkout-total-amount').textContent = `${total.toFixed(2)}€`;

            document.getElementById('checkout-name').value = currentUser.name || '';
            if (currentUser.address) {
                document.getElementById('checkout-address').value = currentUser.address.street || '';
                document.getElementById('checkout-city').value = currentUser.address.city || '';
                document.getElementById('checkout-zip').value = currentUser.address.zip || '';
            }

            const checkoutForm = document.getElementById('checkout-form');
            if (checkoutForm) {
                checkoutForm.onsubmit = async function (e) {
                    e.preventDefault();

                    // --- PAYMENT VALIDATION START ---
                    const cardNumber = document.getElementById('card-number').value.replace(/\s/g, '');
                    const cardExpiry = document.getElementById('card-expiry').value;
                    const cardCvc = document.getElementById('card-cvc').value;

                    // 1. Validate Card Number (16 digits)
                    if (cardNumber.length !== 16 || isNaN(cardNumber)) {
                        swalAlert('error', 'El número de tarjeta debe tener 16 dígitos.');
                        return;
                    }

                    // 2. Validate Expiry Date
                    if (cardExpiry.length !== 5 || !cardExpiry.includes('/')) {
                        swalAlert('error', 'Fecha de expiración inválida. Formato: MM/YY');
                        return;
                    }

                    const [expMonth, expYear] = cardExpiry.split('/');
                    const month = parseInt(expMonth, 10);
                    const year = parseInt('20' + expYear, 10);
                    const now = new Date();
                    const currentMonth = now.getMonth() + 1;
                    const currentYear = now.getFullYear();

                    if (month < 1 || month > 12) {
                        swalAlert('error', 'Mes de expiración inválido (01-12).');
                        return;
                    }

                    if (year < currentYear || (year === currentYear && month < currentMonth)) {
                        swalAlert('error', 'La tarjeta ha expirado.');
                        return;
                    }

                    // 3. Validate CVC (3 digits)
                    if (cardCvc.length !== 3 || isNaN(cardCvc)) {
                        swalAlert('error', 'El CVV debe tener 3 dígitos.');
                        return;
                    }
                    // --- PAYMENT VALIDATION END ---

                    const name = document.getElementById('checkout-name').value;
                    const address = document.getElementById('checkout-address').value;
                    const city = document.getElementById('checkout-city').value;
                    const zip = document.getElementById('checkout-zip').value;
                    const currentUser = JSON.parse(localStorage.getItem('currentUser'));
                    if (!currentUser || !currentUser.id) {
                        swalAlert('warning', 'Debes iniciar sesión para realizar el pedido.');
                        return;
                    }
                    const direccion_envio = {
                        nombre: name,
                        direccion: address,
                        ciudad: city,
                        cp: zip,
                        pais: 'España'
                    };
                    const items = cart.map(item => ({
                        id_producto: item.id,
                        cantidad: 1,
                        talla: item.size || 'M',
                        precio_compra: item.price
                    }));
                    const importe_total = items.reduce((acc, item) => acc + item.precio_compra * item.cantidad, 0);
                    try {
                        const response = await fetch('http://localhost:3000/api/orders', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({
                                id_usuario: currentUser.id,
                                direccion_envio,
                                importe_total,
                                items
                            })
                        });
                        const data = await response.json();
                        if (response.ok) {
                            swalAlert('success', '¡Pedido realizado con éxito!');
                            cart = [];
                            saveCart();
                            updateCartUI();
                            document.getElementById('checkout-modal').classList.remove('active');
                        } else {
                            swalAlert('error', data.message || 'Error al procesar el pedido');
                        }
                    } catch (error) {
                        console.error('Error al enviar pedido:', error);
                        swalAlert('error', 'Error de conexión con el servidor');
                    }
                };
            }
        });
    }

    if (closeCheckout) {
        closeCheckout.addEventListener('click', () => {
            checkoutModal.classList.remove('active');
        });
    }



    const menuToggle = document.getElementById('menu-toggle');
    const navLinks = document.getElementById('nav-links');

    if (menuToggle && navLinks) {
        menuToggle.addEventListener('click', () => {
            navLinks.classList.toggle('active');
            const icon = menuToggle.querySelector('i');
            if (navLinks.classList.contains('active')) {
                icon.classList.remove('fa-bars');
                icon.classList.add('fa-times');
            } else {
                icon.classList.remove('fa-times');
                icon.classList.add('fa-bars');
            }
        });

        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('active');
                const icon = menuToggle.querySelector('i');
                icon.classList.remove('fa-times');
                icon.classList.add('fa-bars');
            });
        });
    }

    const uploadBtn = document.getElementById('hero-upload-btn');
    const uploadModal = document.getElementById('upload-modal');
    const closeUpload = document.getElementById('close-upload');
    const uploadForm = document.getElementById('upload-design-form');
    const designFileInput = document.getElementById('design-file');
    const fileNameDisplay = document.getElementById('file-name');

    if (uploadBtn && uploadModal) {
        uploadBtn.addEventListener('click', () => {
            if (!currentUser) {
                swalAlert('warning', 'Debes iniciar sesión para subir tus diseños.');
                loginModal.classList.add('active');
                return;
            }
            uploadModal.classList.add('active');
        });
    }

    if (closeUpload) {
        closeUpload.addEventListener('click', () => {
            uploadModal.classList.remove('active');
        });
    }

    if (designFileInput && fileNameDisplay) {
        designFileInput.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (file) {
                fileNameDisplay.textContent = file.name;
            } else {
                fileNameDisplay.textContent = 'Ningún archivo seleccionado';
            }
        });
    }

    if (uploadForm) {
        uploadForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            const title = document.getElementById('design-title').value;
            const description = document.getElementById('design-description').value;
            const file = designFileInput.files[0];

            if (!file) {
                swalAlert('warning', 'Por favor, selecciona una imagen.');
                return;
            }

            const formData = new FormData();
            formData.append('userId', currentUser.id);
            formData.append('title', title);
            formData.append('description', description);
            formData.append('image', file);

            try {
                const response = await fetch('http://localhost:3000/api/community/upload', {
                    method: 'POST',
                    body: formData
                });

                const data = await response.json();

                if (response.ok) {
                    const newDesign = data.design;
                    communityDesigns.unshift(newDesign);
                    renderCommunity(communityDesigns);

                    uploadModal.classList.remove('active');
                    uploadForm.reset();
                    fileNameDisplay.textContent = 'Ningún archivo seleccionado';

                    const gallery = document.querySelector('.community-gallery');
                    if (gallery) {
                        gallery.scrollIntoView({ behavior: 'smooth' });
                    }

                    swalAlert('success', '¡Diseño subido con éxito!');
                } else {
                    swalAlert('error', data.message || 'Error al subir diseño');
                }
            } catch (error) {
                console.error('Error:', error);
                swalAlert('error', 'Error de conexión con el servidor');
            }
        });
    }

    async function loadDesigns() {
        try {
            const response = await fetch('http://localhost:3000/api/community/designs');
            if (response.ok) {
                const designs = await response.json();

                if (designs.length > 0) {
                    designs.forEach(d => {
                        if (!communityDesigns.find(cd => cd.id === d.id)) {
                            communityDesigns.unshift(d);
                        }
                    });
                }
                renderCommunity(communityDesigns);
            }
        } catch (error) {
            console.error('Error fetching designs:', error);
        }
    }
    loadDesigns();

    const subscribeBtns = document.querySelectorAll('.subscribe-btn');
    const subscriptionModal = document.getElementById('subscription-modal');
    const closeSubscription = document.getElementById('close-subscription');
    const subscriptionForm = document.getElementById('subscription-form');
    const modalPlanName = document.getElementById('modal-plan-name');
    const modalPlanPrice = document.getElementById('modal-plan-price');
    let selectedPlan = null;

    if (subscribeBtns.length > 0 && subscriptionModal) {
        subscribeBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                if (!currentUser) {
                    swalAlert('warning', 'Debes iniciar sesión para suscribirte.');
                    if (loginModal) loginModal.classList.add('active');
                    return;
                }

                selectedPlan = {
                    name: btn.dataset.plan,
                    price: btn.dataset.price
                };

                modalPlanName.textContent = selectedPlan.name;
                modalPlanPrice.textContent = `${selectedPlan.price}€`;
                subscriptionModal.classList.add('active');
            });
        });
    }

    if (closeSubscription) {
        closeSubscription.addEventListener('click', () => {
            subscriptionModal.classList.remove('active');
        });
    }

    if (subscriptionForm) {
        subscriptionForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!currentUser || !selectedPlan) return;

            try {
                const response = await fetch('http://localhost:3000/api/auth/subscribe', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({
                        userId: currentUser.id,
                        planName: selectedPlan.name,
                        price: selectedPlan.price
                    })
                });

                const data = await response.json();

                if (response.ok) {
                    swalAlert('success', '¡Suscripción realizada con éxito!');
                    subscriptionModal.classList.remove('active');

                    currentUser.subscription = selectedPlan.name;
                    localStorage.setItem('currentUser', JSON.stringify(currentUser));

                    updateProfileUI();
                } else {
                    swalAlert('error', data.error || 'Error al procesar la suscripción');
                }
            } catch (error) {
                console.error('Error:', error);
                swalAlert('error', 'Error de conexión');
            }
        });
    }

    function updateProfileUI() {
        const profileName = document.getElementById('profile-name');
        if (profileName && currentUser) {
            let subscriptionText = currentUser.subscription ? ` | Plan: ${currentUser.subscription}` : '';
            profileName.textContent = `${currentUser.name}${subscriptionText}`;
        }
    }

    updateProfileUI();
}

console.log('DanClothes App Fully Loaded');

// Payment Input Formatting
document.addEventListener('DOMContentLoaded', () => {
    const cardInput = document.getElementById('card-number');
    const expiryInput = document.getElementById('card-expiry');
    const cvcInput = document.getElementById('card-cvc');

    if (cardInput && expiryInput && cvcInput) {
        // Format Card Number (Spaces every 4 digits)
        cardInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 16) value = value.slice(0, 16);
            e.target.value = value.replace(/(\d{4})(?=\d)/g, '$1 ');
        });

        // Format Expiry (MM/YY)
        expiryInput.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 4) value = value.slice(0, 4);
            if (value.length >= 2) {
                value = value.slice(0, 2) + '/' + value.slice(2);
            }
            e.target.value = value;
        });

        // Format CVC (Max 3 digits)
        cvcInput.addEventListener('input', (e) => {
            e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3);
        });
    }
});

