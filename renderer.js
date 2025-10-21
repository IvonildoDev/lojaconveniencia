// Utility functions
function showMessage(message, type) {
    // Remove existing messages
    const existingMessages = document.querySelectorAll('.message');
    existingMessages.forEach(msg => msg.remove());

    // Create new message
    const messageDiv = document.createElement('div');
    messageDiv.className = `message ${type}`;
    messageDiv.textContent = message;

    // Insert at the top of main content or body
    const mainContent = document.querySelector('.main-content') || document.body;
    mainContent.insertBefore(messageDiv, mainContent.firstChild);

    // Auto remove after 5 seconds
    setTimeout(() => {
        if (messageDiv.parentNode) {
            messageDiv.remove();
        }
    }, 5000);
}

// Customer operations
async function loadCustomers() {
    try {
        const customers = await window.electronAPI.getCustomers();
        const cardsContainer = document.querySelector('#customersCards');

        if (!cardsContainer) return;

        cardsContainer.innerHTML = '';

        if (customers.length === 0) {
            cardsContainer.innerHTML = '<div class="empty-grid-message">Nenhum cliente cadastrado</div>';
            return;
        }

        customers.forEach(customer => {
            const card = document.createElement('div');
            card.className = 'customer-card';

            const fullAddress = customer.address && customer.number
                ? `${customer.address}, ${customer.number}`
                : customer.address || '';

            const whatsappMessage = encodeURIComponent(
                `*Dados para Entrega*\n\n` +
                `📦 Cliente: ${customer.name}\n` +
                `📍 Endereço: ${fullAddress}\n` +
                `🏙️ Cidade: ${customer.city || 'Não informada'}\n` +
                `📞 Telefone: ${customer.phone || 'Não informado'}\n` +
                (customer.notes ? `📝 Obs: ${customer.notes}` : '')
            );

            card.innerHTML = `
                <div class="customer-card-header">
                    <h4>👤 ${customer.name}</h4>
                    <span class="customer-id">#${customer.id}</span>
                </div>
                <div class="customer-card-body">
                    <div class="customer-info">
                        <div class="info-item">
                            <span class="info-label">📞 Telefone:</span>
                            <span class="info-value">${customer.phone || 'Não informado'}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">📍 Endereço:</span>
                            <span class="info-value">${fullAddress || 'Não informado'}</span>
                        </div>
                        <div class="info-item">
                            <span class="info-label">🏙️ Cidade:</span>
                            <span class="info-value">${customer.city || 'Não informada'}</span>
                        </div>
                        ${customer.notes ? `
                        <div class="info-item">
                            <span class="info-label">📝 Observações:</span>
                            <span class="info-value">${customer.notes}</span>
                        </div>
                        ` : ''}
                    </div>
                </div>
                <div class="customer-card-actions">
                    <button class="btn btn-whatsapp btn-share-whatsapp" data-phone="${customer.phone}" data-message="${whatsappMessage}">
                        <span>💬</span> WhatsApp
                    </button>
                    <button class="btn btn-print btn-print-customer" data-customer='${JSON.stringify(customer)}'>
                        <span>🖨️</span> Imprimir
                    </button>
                    <button class="btn btn-danger btn-delete-customer" data-id="${customer.id}">
                        <span>🗑️</span> Excluir
                    </button>
                </div>
            `;

            // Add event listeners
            const deleteBtn = card.querySelector('.btn-delete-customer');
            deleteBtn.addEventListener('click', () => deleteCustomer(customer.id));

            const whatsappBtn = card.querySelector('.btn-share-whatsapp');
            whatsappBtn.addEventListener('click', () => shareOnWhatsApp(customer.phone, whatsappMessage));

            const printBtn = card.querySelector('.btn-print-customer');
            printBtn.addEventListener('click', () => printCustomerData(customer)); cardsContainer.appendChild(card);
        });
    } catch (error) {
        console.error('Error loading customers:', error);
        showMessage('Erro ao carregar clientes', 'error');
    }
}

function shareOnWhatsApp(phone, message) {
    // Remove formatting from phone number
    const cleanPhone = phone ? phone.replace(/\D/g, '') : '';

    // Create WhatsApp URL
    let whatsappUrl;
    if (cleanPhone) {
        // Send to specific number with message
        whatsappUrl = `https://wa.me/55${cleanPhone}?text=${message}`;
    } else {
        // Just open WhatsApp with message to share
        whatsappUrl = `https://wa.me/?text=${message}`;
    }

    // Open in default browser using electronAPI
    window.electronAPI.openExternal(whatsappUrl);
}

function printCustomerData(customer) {
    const printWindow = window.open('', '_blank', 'width=800,height=600');

    const fullAddress = customer.address && customer.number
        ? `${customer.address}, ${customer.number}`
        : customer.address || 'Não informado';

    const printContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Dados do Cliente - ${customer.name}</title>
            <style>
                * {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }
                body {
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    padding: 40px;
                    background: white;
                }
                .print-container {
                    max-width: 600px;
                    margin: 0 auto;
                    border: 2px solid #333;
                    padding: 30px;
                    border-radius: 10px;
                }
                .header {
                    text-align: center;
                    margin-bottom: 30px;
                    padding-bottom: 20px;
                    border-bottom: 2px solid #667eea;
                }
                .header h1 {
                    color: #667eea;
                    font-size: 28px;
                    margin-bottom: 10px;
                }
                .header p {
                    color: #666;
                    font-size: 14px;
                }
                .info-section {
                    margin-bottom: 30px;
                }
                .info-row {
                    display: flex;
                    padding: 15px 0;
                    border-bottom: 1px solid #e1e8ed;
                }
                .info-row:last-child {
                    border-bottom: none;
                }
                .info-label {
                    font-weight: bold;
                    color: #2c3e50;
                    min-width: 150px;
                    font-size: 16px;
                }
                .info-value {
                    color: #555;
                    flex: 1;
                    font-size: 16px;
                }
                .delivery-section {
                    background: #f8f9fa;
                    padding: 20px;
                    border-radius: 8px;
                    margin-top: 20px;
                }
                .delivery-section h2 {
                    color: #667eea;
                    font-size: 20px;
                    margin-bottom: 15px;
                }
                .notes-section {
                    background: #fff9e6;
                    padding: 15px;
                    border-radius: 8px;
                    margin-top: 20px;
                    border-left: 4px solid #ffc107;
                }
                .notes-section h3 {
                    color: #f57c00;
                    font-size: 16px;
                    margin-bottom: 10px;
                }
                .notes-section p {
                    color: #555;
                    line-height: 1.6;
                }
                .footer {
                    text-align: center;
                    margin-top: 40px;
                    padding-top: 20px;
                    border-top: 1px solid #e1e8ed;
                    color: #999;
                    font-size: 12px;
                }
                @media print {
                    body {
                        padding: 20px;
                    }
                    .print-container {
                        border: none;
                    }
                }
            </style>
        </head>
        <body>
            <div class="print-container">
                <div class="header">
                    <h1>📋 Dados do Cliente</h1>
                    <p>Informações para Entrega</p>
                </div>
                
                <div class="info-section">
                    <div class="info-row">
                        <span class="info-label">👤 Cliente:</span>
                        <span class="info-value">${customer.name}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">📞 Telefone:</span>
                        <span class="info-value">${customer.phone || 'Não informado'}</span>
                    </div>
                </div>

                <div class="delivery-section">
                    <h2>📦 Endereço de Entrega</h2>
                    <div class="info-row">
                        <span class="info-label">📍 Endereço:</span>
                        <span class="info-value">${fullAddress}</span>
                    </div>
                    <div class="info-row">
                        <span class="info-label">🏙️ Cidade:</span>
                        <span class="info-value">${customer.city || 'Não informada'}</span>
                    </div>
                </div>

                ${customer.notes ? `
                <div class="notes-section">
                    <h3>📝 Observações</h3>
                    <p>${customer.notes}</p>
                </div>
                ` : ''}

                <div class="footer">
                    <p>Impresso em ${new Date().toLocaleDateString('pt-BR')} às ${new Date().toLocaleTimeString('pt-BR')}</p>
                    <p>Sistema de Gestão - Lojas de Conveniência</p>
                </div>
            </div>
        </body>
        </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();

    // Wait for content to load then print
    printWindow.onload = function () {
        setTimeout(() => {
            printWindow.print();
        }, 250);
    };
}

async function saveCustomer(event) {
    event.preventDefault();

    const phone = document.getElementById('customerPhone').value.trim();

    // Validate phone length (must be 10 or 11 digits)
    if (phone && (phone.length < 10 || phone.length > 11 || !/^\d+$/.test(phone))) {
        showMessage('Telefone deve conter entre 10 e 11 dígitos numéricos', 'error');
        return;
    }

    const customer = {
        name: document.getElementById('customerName').value.trim(),
        phone: phone,
        address: document.getElementById('customerAddress').value.trim(),
        city: document.getElementById('customerCity').value.trim(),
        number: document.getElementById('customerNumber').value.trim(),
        notes: document.getElementById('customerNotes').value.trim()
    };

    if (!customer.name) {
        showMessage('Nome do cliente é obrigatório', 'error');
        return;
    }

    try {
        await window.electronAPI.createCustomer(customer);
        document.getElementById('customerForm').reset();
        loadCustomers();
        loadCustomersForSales();
        showMessage('Cliente salvo com sucesso!', 'success');
    } catch (error) {
        console.error('Error saving customer:', error);
        showMessage('Erro ao salvar cliente', 'error');
    }
}

async function deleteCustomer(id) {
    if (confirm('Tem certeza que deseja excluir este cliente?')) {
        try {
            await window.electronAPI.deleteCustomer(id);
            loadCustomers();
            loadCustomersForSales();
            showMessage('Cliente excluído com sucesso!', 'success');
        } catch (error) {
            console.error('Error deleting customer:', error);
            showMessage('Erro ao excluir cliente', 'error');
        }
    }
}

// Product operations
async function loadProducts() {
    try {
        const products = await window.electronAPI.getProducts();
        const tbody = document.querySelector('#productsTable tbody');
        tbody.innerHTML = '';

        if (products.length === 0) {
            tbody.innerHTML = '<tr><td colspan="8" class="empty-table-message">Nenhum produto cadastrado</td></tr>';
            return;
        }

        products.forEach(product => {
            const row = tbody.insertRow();
            const unitLabels = {
                'un': 'Unidade',
                'kg': 'Kg',
                'l': 'Litro',
                'pct': 'Pacote'
            };

            row.innerHTML = `
                <td>${product.id}</td>
                <td>${product.barcode || '-'}</td>
                <td>${product.name}</td>
                <td>${product.description || '-'}</td>
                <td>R$ ${product.price.toFixed(2)}</td>
                <td>${unitLabels[product.unit] || 'Unidade'}</td>
                <td>${product.stock}</td>
                <td>
                    <div class="action-buttons">
                        <button class="btn btn-sm btn-primary btn-edit-product" data-id="${product.id}" title="Editar produto">
                            <span>✏️</span>
                        </button>
                        <button class="btn btn-sm btn-warning btn-label-product" data-id="${product.id}" title="Gerar etiqueta">
                            <span>🏷️</span>
                        </button>
                        <button class="btn btn-sm btn-danger btn-delete-product" data-id="${product.id}" title="Excluir produto">
                            <span>🗑️</span>
                        </button>
                    </div>
                </td>
            `;

            // Add event listeners
            const editBtn = row.querySelector('.btn-edit-product');
            editBtn.addEventListener('click', () => editProduct(product.id));

            const labelBtn = row.querySelector('.btn-label-product');
            labelBtn.addEventListener('click', () => printLabel(product));

            const deleteBtn = row.querySelector('.btn-delete-product');
            deleteBtn.addEventListener('click', () => deleteProduct(product.id));
        });
    } catch (error) {
        console.error('Error loading products:', error);
        showMessage('Erro ao carregar produtos', 'error');
    }
}

function generateBarcode() {
    // Generate EAN-13 compatible barcode (13 digits)
    const timestamp = Date.now().toString().slice(-12);
    const randomDigit = Math.floor(Math.random() * 10);
    const barcode = timestamp + randomDigit;

    document.getElementById('productBarcode').value = barcode;
    displayBarcode(barcode);
    showMessage('Código de barras gerado!', 'success');
}

function displayBarcode(code) {
    const display = document.getElementById('barcodeDisplay');
    if (!code) {
        display.innerHTML = '';
        return;
    }

    display.innerHTML = `
        <div class="barcode-visual">
            <svg viewBox="0 0 200 80" xmlns="http://www.w3.org/2000/svg">
                <rect x="10" y="10" width="2" height="50" fill="#000"/>
                <rect x="14" y="10" width="1" height="50" fill="#000"/>
                <rect x="17" y="10" width="3" height="50" fill="#000"/>
                <rect x="22" y="10" width="1" height="50" fill="#000"/>
                <rect x="25" y="10" width="2" height="50" fill="#000"/>
                <rect x="29" y="10" width="3" height="50" fill="#000"/>
                <rect x="34" y="10" width="1" height="50" fill="#000"/>
                <rect x="37" y="10" width="2" height="50" fill="#000"/>
                <rect x="41" y="10" width="1" height="50" fill="#000"/>
                <rect x="44" y="10" width="3" height="50" fill="#000"/>
                <rect x="49" y="10" width="2" height="50" fill="#000"/>
                <rect x="53" y="10" width="1" height="50" fill="#000"/>
                <rect x="56" y="10" width="2" height="50" fill="#000"/>
                <rect x="60" y="10" width="3" height="50" fill="#000"/>
                <rect x="65" y="10" width="1" height="50" fill="#000"/>
                <text x="100" y="75" text-anchor="middle" font-size="12" fill="#000">${code}</text>
            </svg>
        </div>
    `;
}

async function saveProduct(event) {
    event.preventDefault();

    const expiryDateInput = document.getElementById('productExpiryDate');
    const barcodeInput = document.getElementById('productBarcode');
    const descriptionInput = document.getElementById('productDescription');
    const unitInput = document.getElementById('productUnit');
    const productIdInput = document.getElementById('productId');

    const product = {
        name: document.getElementById('productName').value.trim(),
        price: parseFloat(document.getElementById('productPrice').value),
        stock: parseInt(document.getElementById('productStock').value),
        expiry_date: expiryDateInput ? expiryDateInput.value : null,
        barcode: barcodeInput ? barcodeInput.value.trim() : null,
        description: descriptionInput ? descriptionInput.value.trim() : '',
        unit: unitInput ? unitInput.value : 'un'
    };

    if (!product.name || product.price <= 0 || product.stock < 0) {
        showMessage('Preencha todos os campos corretamente', 'error');
        return;
    }

    try {
        const productId = productIdInput ? productIdInput.value : null;

        if (productId) {
            // Update existing product
            await window.electronAPI.updateProduct(parseInt(productId), product);
            showMessage('Produto atualizado com sucesso!', 'success');
        } else {
            // Create new product
            await window.electronAPI.createProduct(product);
            showMessage('Produto salvo com sucesso!', 'success');
        }

        document.getElementById('productForm').reset();
        document.getElementById('barcodeDisplay').innerHTML = '';
        if (productIdInput) productIdInput.value = '';
        loadProducts();
        loadProductsForSales();
    } catch (error) {
        console.error('Error saving product:', error);
        if (error.message && error.message.includes('UNIQUE')) {
            showMessage('Código de barras já cadastrado para outro produto', 'error');
        } else {
            showMessage('Erro ao salvar produto', 'error');
        }
    }
}

async function editProduct(id) {
    try {
        const products = await window.electronAPI.getProducts();
        const product = products.find(p => p.id === id);

        if (product) {
            document.getElementById('productId').value = product.id;
            document.getElementById('productName').value = product.name;
            document.getElementById('productPrice').value = product.price;
            document.getElementById('productStock').value = product.stock;

            if (document.getElementById('productExpiryDate')) {
                document.getElementById('productExpiryDate').value = product.expiry_date || '';
            }

            if (document.getElementById('productBarcode')) {
                document.getElementById('productBarcode').value = product.barcode || '';
            }

            if (document.getElementById('productDescription')) {
                document.getElementById('productDescription').value = product.description || '';
            }

            if (document.getElementById('productUnit')) {
                document.getElementById('productUnit').value = product.unit || 'un';
            }

            // Scroll to form
            document.getElementById('productForm').scrollIntoView({ behavior: 'smooth' });
            document.getElementById('productName').focus();
        }
    } catch (error) {
        console.error('Error loading product for edit:', error);
        showMessage('Erro ao carregar produto', 'error');
    }
}

async function deleteProduct(id) {
    if (confirm('Tem certeza que deseja excluir este produto?')) {
        try {
            await window.electronAPI.deleteProduct(id);
            loadProducts();
            loadProductsForSales();
            showMessage('Produto excluído com sucesso!', 'success');
        } catch (error) {
            console.error('Error deleting product:', error);
            showMessage('Erro ao excluir produto', 'error');
        }
    }
}

function printLabel(product) {
    const printWindow = window.open('', '_blank', 'width=400,height=300');

    const unitLabels = {
        'un': 'Unidade',
        'kg': 'Kg',
        'l': 'Litro',
        'pct': 'Pacote'
    };

    // Generate barcode SVG
    function generateBarcodeSVG(code) {
        if (!code) return '';

        // Simple barcode representation using bars
        const bars = code.split('').map(digit => {
            // Each digit has a pattern of bars (simplified)
            const patterns = {
                '0': '0001101', '1': '0011001', '2': '0010011', '3': '0111101',
                '4': '0100011', '5': '0110001', '6': '0101111', '7': '0111011',
                '8': '0110111', '9': '0001011'
            };
            return patterns[digit] || '0101010';
        }).join('');

        let x = 0;
        const barWidth = 2;
        const height = 60;
        let svgBars = '';

        for (let i = 0; i < bars.length; i++) {
            if (bars[i] === '1') {
                svgBars += `<rect x="${x}" y="0" width="${barWidth}" height="${height}" fill="black"/>`;
            }
            x += barWidth;
        }

        return `
            <svg width="${bars.length * barWidth}" height="${height}" viewBox="0 0 ${bars.length * barWidth} ${height}" style="max-width: 100%;">
                ${svgBars}
            </svg>
        `;
    }

    const printContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Etiqueta - ${product.name}</title>
            <style>
                * {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }
                body {
                    font-family: 'Arial', sans-serif;
                    padding: 10px;
                    background: white;
                }
                .label-container {
                    width: 100mm;
                    height: 50mm;
                    border: 2px dashed #333;
                    padding: 10px;
                    margin: 0 auto;
                    display: flex;
                    flex-direction: column;
                    justify-content: space-between;
                }
                .label-header {
                    text-align: center;
                    margin-bottom: 5px;
                }
                .label-title {
                    font-size: 16px;
                    font-weight: bold;
                    color: #2c3e50;
                    margin-bottom: 2px;
                }
                .label-description {
                    font-size: 10px;
                    color: #666;
                    font-style: italic;
                    max-height: 25px;
                    overflow: hidden;
                }
                .label-barcode-container {
                    text-align: center;
                    margin: 5px 0;
                    padding: 5px;
                    background: white;
                }
                .barcode-visual {
                    display: flex;
                    justify-content: center;
                    margin-bottom: 3px;
                }
                .barcode-number {
                    font-family: 'Courier New', monospace;
                    font-size: 12px;
                    font-weight: bold;
                    letter-spacing: 3px;
                    color: #000;
                }
                .label-details {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    padding: 5px 0;
                    border-top: 1px dashed #ccc;
                    border-bottom: 1px dashed #ccc;
                    margin: 5px 0;
                }
                .label-detail-item {
                    text-align: center;
                }
                .label-detail-label {
                    font-size: 9px;
                    color: #666;
                    text-transform: uppercase;
                }
                .label-detail-value {
                    font-size: 14px;
                    font-weight: bold;
                    color: #2c3e50;
                }
                .label-price {
                    font-size: 22px;
                    font-weight: bold;
                    color: #27ae60;
                }
                .label-stock {
                    font-size: 12px;
                    color: #e74c3c;
                }
                .no-barcode-message {
                    text-align: center;
                    font-size: 11px;
                    color: #999;
                    padding: 10px;
                }
                .label-footer {
                    text-align: center;
                    font-size: 9px;
                    color: #999;
                    margin-top: auto;
                }
                .label-company {
                    font-weight: bold;
                    color: #667eea;
                    font-size: 10px;
                }
                @media print {
                    body {
                        padding: 0;
                    }
                    .label-container {
                        border: none;
                        padding: 5px;
                    }
                    .label-details {
                        justify-content: space-around;
                        border-top: 1px solid #000;
                        border-bottom: 1px solid #000;
                        padding: 8px 0;
                        margin-bottom: 0;
                    }
                    .label-title {
                        font-size: 20px;
                    }
                    .label-price {
                        font-size: 28px;
                    }
                    .barcode-number {
                        font-size: 14px;
                    }
                }
            </style>
        </head>
        <body>
            <div class="label-container">
                <div class="label-header">
                    <div class="label-title">${product.name}</div>
                    ${product.description ? `<div class="label-description">${product.description}</div>` : ''}
                </div>
                
                ${product.barcode ? `
                <div class="label-barcode-container">
                    <div class="barcode-visual">
                        ${generateBarcodeSVG(product.barcode)}
                    </div>
                    <div class="barcode-number">${product.barcode}</div>
                </div>
                ` : '<div class="no-barcode-message">Sem código de barras</div>'}
                
                <div class="label-details">
                    <div class="label-detail-item">
                        <div class="label-detail-label">Preço</div>
                        <div class="label-price">R$ ${product.price.toFixed(2)}</div>
                    </div>
                    <div class="label-detail-item">
                        <div class="label-detail-label">Unidade</div>
                        <div class="label-detail-value">${unitLabels[product.unit] || 'Unidade'}</div>
                    </div>
                </div>
            </div>
        </body>
        </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();

    // Wait for content to load then print
    printWindow.onload = function () {
        setTimeout(() => {
            printWindow.print();
        }, 250);
    };
}

// Sales operations
async function loadCustomersForSales() {
    try {
        const customers = await window.electronAPI.getCustomers();
        const select = document.getElementById('saleCustomer');
        const currentValue = select.value;
        select.innerHTML = '<option value="">Selecione um cliente</option>';

        customers.forEach(customer => {
            const option = document.createElement('option');
            option.value = customer.id;
            option.textContent = customer.name;
            select.appendChild(option);
        });

        select.value = currentValue;
    } catch (error) {
        console.error('Error loading customers for sales:', error);
    }
}

async function loadProductsForSales() {
    try {
        const products = await window.electronAPI.getProducts();
        window.products = products; // Store for price lookup

        const selects = document.querySelectorAll('.saleProduct');
        selects.forEach(select => {
            const currentValue = select.value;
            select.innerHTML = '<option value="">Selecione um produto</option>';

            products.forEach(product => {
                const option = document.createElement('option');
                option.value = product.id;
                option.textContent = `${product.name} - R$ ${product.price.toFixed(2)}`;
                option.dataset.price = product.price;
                select.appendChild(option);
            });

            select.value = currentValue;
        });
    } catch (error) {
        console.error('Error loading products for sales:', error);
    }
}

function addSaleItem() {
    const container = document.getElementById('saleItems');
    const itemDiv = document.createElement('div');
    itemDiv.className = 'sale-item';
    itemDiv.innerHTML = `
        <select class="saleProduct" required>
            <option value="">Selecione um produto</option>
        </select>
        <input type="number" class="saleQuantity" placeholder="Quantidade" min="1" required>
        <button type="button" class="btn btn-danger btn-remove-item">
            <span>🗑️</span> Remover
        </button>
    `;
    container.appendChild(itemDiv);

    // Add event listeners to new elements
    const select = itemDiv.querySelector('.saleProduct');
    const input = itemDiv.querySelector('.saleQuantity');
    const removeBtn = itemDiv.querySelector('.btn-remove-item');

    select.addEventListener('change', updateTotal);
    input.addEventListener('change', updateTotal);
    removeBtn.addEventListener('click', function () {
        removeSaleItem(this);
    });

    loadProductsForSales();
}

function removeSaleItem(button) {
    button.parentElement.remove();
    updateTotal();
}

function updateTotal() {
    let total = 0;
    const items = document.querySelectorAll('.sale-item');

    items.forEach(item => {
        const productSelect = item.querySelector('.saleProduct');
        const quantityInput = item.querySelector('.saleQuantity');

        if (productSelect.value && quantityInput.value) {
            const selectedOption = productSelect.options[productSelect.selectedIndex];
            const price = parseFloat(selectedOption.dataset.price || 0);
            const quantity = parseInt(quantityInput.value || 0);
            total += price * quantity;
        }
    });

    document.getElementById('saleTotal').textContent = total.toFixed(2);
}

async function saveSale(event) {
    event.preventDefault();

    const customerId = document.getElementById('saleCustomer').value;
    const items = [];

    document.querySelectorAll('.sale-item').forEach(item => {
        const productSelect = item.querySelector('.saleProduct');
        const quantityInput = item.querySelector('.saleQuantity');

        if (productSelect.value && quantityInput.value) {
            const selectedOption = productSelect.options[productSelect.selectedIndex];
            items.push({
                product_id: parseInt(productSelect.value),
                quantity: parseInt(quantityInput.value),
                price: parseFloat(selectedOption.dataset.price)
            });
        }
    });

    if (!customerId) {
        showMessage('Selecione um cliente', 'error');
        return;
    }

    if (items.length === 0) {
        showMessage('Adicione pelo menos um item à venda', 'error');
        return;
    }

    try {
        await window.electronAPI.createSale({ customer_id: parseInt(customerId), items });
        document.getElementById('saleForm').reset();
        document.getElementById('saleItems').innerHTML = `
            <div class="sale-item">
                <select class="saleProduct" required onchange="updateTotal()">
                    <option value="">Selecione um produto</option>
                </select>
                <input type="number" class="saleQuantity" placeholder="Quantidade" min="1" required onchange="updateTotal()">
                <button type="button" class="btn btn-danger" onclick="removeSaleItem(this)">
                    <span>🗑️</span> Remover
                </button>
            </div>
        `;
        document.getElementById('saleTotal').textContent = '0.00';
        loadProductsForSales();
        loadSales();
        showMessage('Venda realizada com sucesso!', 'success');
    } catch (error) {
        console.error('Error saving sale:', error);
        showMessage('Erro ao realizar venda', 'error');
    }
}

async function loadSales() {
    try {
        const sales = await window.electronAPI.getSales();
        const tbody = document.querySelector('#salesTable tbody');
        tbody.innerHTML = '';

        if (sales.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="empty-table-message">Nenhuma venda realizada</td></tr>';
            return;
        }

        sales.forEach(sale => {
            const itemsText = sale.items.map(item =>
                `Produto ${item.product_id}: ${item.quantity}x R$ ${item.price.toFixed(2)}`
            ).join('; ');

            const row = tbody.insertRow();
            row.innerHTML = `
                <td>${sale.id}</td>
                <td>${sale.customer_name || 'Cliente não encontrado'}</td>
                <td>${new Date(sale.date).toLocaleDateString('pt-BR')}</td>
                <td>R$ ${sale.total.toFixed(2)}</td>
                <td>${itemsText}</td>
            `;
        });
    } catch (error) {
        console.error('Error loading sales:', error);
        showMessage('Erro ao carregar vendas', 'error');
    }
}

// Initialize based on current page
document.addEventListener('DOMContentLoaded', () => {
    // Check which page we're on and initialize accordingly
    if (document.getElementById('customersCards')) {
        loadCustomers();
        document.getElementById('customerForm').addEventListener('submit', saveCustomer);

        // Toggle form visibility
        const toggleBtn = document.getElementById('toggleCustomerForm');
        const formContainer = document.getElementById('customerFormContainer');
        const cancelBtn = document.getElementById('cancelCustomerForm');

        if (toggleBtn && formContainer) {
            toggleBtn.addEventListener('click', () => {
                const isVisible = !formContainer.classList.contains('hidden');
                formContainer.classList.toggle('hidden');
                toggleBtn.innerHTML = isVisible ?
                    '<span>➕</span> Novo Cliente' :
                    '<span>❌</span> Cancelar';
            });
        }

        if (cancelBtn && formContainer) {
            cancelBtn.addEventListener('click', () => {
                formContainer.classList.add('hidden');
                document.getElementById('customerForm').reset();
                toggleBtn.innerHTML = '<span>➕</span> Novo Cliente';
            });
        }
    } else if (document.getElementById('productsTable')) {
        loadProducts();
        document.getElementById('productForm').addEventListener('submit', saveProduct);

        // Barcode generator button
        const generateBtn = document.getElementById('generateBarcodeBtn');
        if (generateBtn) {
            generateBtn.addEventListener('click', generateBarcode);
        }

        // Barcode scanner support - Global scanner detection
        let scannerBuffer = '';
        let lastKeyTime = Date.now();
        let isScanning = false;

        // Global keydown listener for barcode scanner (works better than keypress)
        document.addEventListener('keydown', (e) => {
            const currentTime = Date.now();
            const timeDiff = currentTime - lastKeyTime;

            // If form is not visible, ignore
            const formContainer = document.getElementById('productFormContainer');
            if (!formContainer || formContainer.classList.contains('hidden')) {
                scannerBuffer = '';
                isScanning = false;
                return;
            }

            // Ignore if user is typing in other fields (except barcode input)
            const activeElement = document.activeElement;
            const barcodeInput = document.getElementById('productBarcode');
            if (activeElement && activeElement.tagName === 'INPUT' && activeElement !== barcodeInput) {
                return;
            }

            // Scanner types very fast (usually < 30ms between chars)
            if (timeDiff < 30) {
                isScanning = true;
            } else if (timeDiff > 100) {
                // Reset if too much time passed
                scannerBuffer = '';
                isScanning = false;
            }

            lastKeyTime = currentTime;

            // Collect characters
            if (e.key === 'Enter') {
                e.preventDefault(); // Prevent form submission

                console.log('Scanner buffer:', scannerBuffer, 'Length:', scannerBuffer.length, 'Is scanning:', isScanning);

                // Scanner finished (most scanners send Enter at the end)
                if (scannerBuffer.length >= 8 && isScanning) {
                    const barcodeInput = document.getElementById('productBarcode');
                    const scannerStatus = document.getElementById('scannerStatus');

                    console.log('✅ Barcode captured:', scannerBuffer);

                    if (barcodeInput) {
                        // Fill the barcode field
                        barcodeInput.value = scannerBuffer;
                        displayBarcode(scannerBuffer);

                        // Visual feedback - green success
                        barcodeInput.style.background = '#d4edda';
                        barcodeInput.style.borderColor = '#28a745';
                        barcodeInput.style.transition = 'all 0.3s ease';

                        setTimeout(() => {
                            barcodeInput.style.background = '';
                            barcodeInput.style.borderColor = '';
                        }, 2000);

                        // Update scanner status
                        if (scannerStatus) {
                            const originalHTML = scannerStatus.innerHTML;
                            scannerStatus.innerHTML = '<span class="scanner-icon">✅</span><span class="scanner-text">Código capturado com sucesso!</span>';
                            scannerStatus.style.background = 'linear-gradient(135deg, #28a745 0%, #20c997 100%)';

                            setTimeout(() => {
                                scannerStatus.innerHTML = originalHTML;
                                scannerStatus.style.background = '';
                            }, 3000);
                        }

                        // Show success message
                        showMessage('✅ Código de barras capturado: ' + scannerBuffer, 'success');

                        // Move focus to next field (product name)
                        const nameInput = document.getElementById('productName');
                        if (nameInput) {
                            setTimeout(() => nameInput.focus(), 150);
                        }
                    }
                }
                scannerBuffer = '';
                isScanning = false;
            } else if (e.key.length === 1) {
                // Only add printable characters to buffer
                scannerBuffer += e.key;
            }
        });

        // Barcode input - manual entry and display
        const barcodeInput = document.getElementById('productBarcode');
        if (barcodeInput) {
            // Display barcode as user types manually
            barcodeInput.addEventListener('input', (e) => {
                displayBarcode(e.target.value);
            });

            // Clear scanner buffer when user manually focuses input
            barcodeInput.addEventListener('focus', () => {
                scannerBuffer = '';
                isScanning = false;
            });

            // Focus barcode input when page loads for immediate scanning
            barcodeInput.focus();
        }

        // Toggle form visibility
        const toggleBtn = document.getElementById('toggleProductForm');
        const formContainer = document.getElementById('productFormContainer');
        const cancelBtn = document.getElementById('cancelProductForm');

        if (toggleBtn && formContainer) {
            toggleBtn.addEventListener('click', () => {
                const isVisible = !formContainer.classList.contains('hidden');
                formContainer.classList.toggle('hidden');
                toggleBtn.innerHTML = isVisible ?
                    '<span>➕</span> Novo Produto' :
                    '<span>❌</span> Cancelar';

                // Focus barcode input when opening form
                if (isVisible) {
                    setTimeout(() => {
                        const barcodeInput = document.getElementById('productBarcode');
                        if (barcodeInput) barcodeInput.focus();
                    }, 100);
                }
            });
        }

        if (cancelBtn && formContainer) {
            cancelBtn.addEventListener('click', () => {
                formContainer.classList.add('hidden');
                document.getElementById('productForm').reset();
                document.getElementById('barcodeDisplay').innerHTML = '';
                toggleBtn.innerHTML = '<span>➕</span> Novo Produto';
            });
        }
    } else if (document.getElementById('salesTable')) {
        // Sales page - PDV system
        // All PDV logic is handled by pdv.js
        // This section only loads helper data for compatibility
        loadCustomersForSales();
    } else if (document.getElementById('expiringProductsTable')) {
        // Reports page initialization
        loadExpiringProducts();
        loadTopSellingProducts();

        // Expiry filter
        const filterExpiryBtn = document.getElementById('filterExpiryBtn');
        if (filterExpiryBtn) {
            filterExpiryBtn.addEventListener('click', loadExpiringProducts);
        }

        // Sales filter
        const filterSalesBtn = document.getElementById('filterSalesBtn');
        const periodFilter = document.getElementById('periodFilter');
        const customDateRange = document.getElementById('customDateRange');

        if (periodFilter) {
            periodFilter.addEventListener('change', () => {
                if (periodFilter.value === 'custom') {
                    customDateRange.classList.remove('hidden');
                    customDateRange.classList.add('flex');
                } else {
                    customDateRange.classList.add('hidden');
                    customDateRange.classList.remove('flex');
                }
            });
        }

        if (filterSalesBtn) {
            filterSalesBtn.addEventListener('click', loadTopSellingProducts);
        }
    }
});

// Report functions
async function loadExpiringProducts() {
    try {
        const daysFilter = parseInt(document.getElementById('expiryDaysFilter').value);
        const products = await window.electronAPI.getExpiringProducts(daysFilter);
        const tbody = document.querySelector('#expiringProductsTable tbody');
        tbody.innerHTML = '';

        if (products.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty-table-message">Nenhum produto próximo ao vencimento</td></tr>';
            return;
        }

        products.forEach(product => {
            const row = tbody.insertRow();
            let statusClass = '';
            let statusText = '';
            let rowClass = '';

            if (product.daysRemaining <= 7) {
                statusClass = 'status-critical';
                statusText = 'CRÍTICO';
                rowClass = 'row-critical';
            } else if (product.daysRemaining <= 15) {
                statusClass = 'status-warning';
                statusText = 'URGENTE';
                rowClass = 'row-warning';
            } else if (product.daysRemaining <= 30) {
                statusClass = 'status-attention';
                statusText = 'ATENÇÃO';
                rowClass = 'row-attention';
            } else {
                statusClass = 'status-ok';
                statusText = 'OK';
            }

            row.className = rowClass;
            row.innerHTML = `
                <td>${product.id}</td>
                <td>${product.name}</td>
                <td>${product.stock}</td>
                <td>${new Date(product.expiry_date).toLocaleDateString('pt-BR')}</td>
                <td><strong>${product.daysRemaining} dias</strong></td>
                <td><span class="${statusClass}">${statusText}</span></td>
            `;
        });
    } catch (error) {
        console.error('Error loading expiring products:', error);
        showMessage('Erro ao carregar produtos vencendo', 'error');
    }
}

async function loadTopSellingProducts() {
    try {
        const period = document.getElementById('periodFilter').value;
        let startDate, endDate;

        const today = new Date();
        endDate = today.toISOString().split('T')[0];

        switch (period) {
            case 'today':
                startDate = endDate;
                break;
            case 'week':
                const weekAgo = new Date(today);
                weekAgo.setDate(today.getDate() - 7);
                startDate = weekAgo.toISOString().split('T')[0];
                break;
            case 'month':
                const monthAgo = new Date(today);
                monthAgo.setMonth(today.getMonth() - 1);
                startDate = monthAgo.toISOString().split('T')[0];
                break;
            case 'custom':
                startDate = document.getElementById('startDate').value;
                endDate = document.getElementById('endDate').value;
                if (!startDate || !endDate) {
                    showMessage('Selecione as datas para o período personalizado', 'error');
                    return;
                }
                break;
        }

        const products = await window.electronAPI.getTopSellingProducts(startDate, endDate);
        const tbody = document.querySelector('#topSellingTable tbody');
        tbody.innerHTML = '';

        if (products.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty-table-message">Nenhuma venda registrada no período</td></tr>';
            return;
        }

        products.forEach((product, index) => {
            const row = tbody.insertRow();
            const position = index + 1;
            let rankClass = '';
            let rankBadge = '';

            if (position === 1) {
                rankClass = 'rank-1';
                rankBadge = '🥇 ';
            } else if (position === 2) {
                rankClass = 'rank-2';
                rankBadge = '🥈 ';
            } else if (position === 3) {
                rankClass = 'rank-3';
                rankBadge = '🥉 ';
            }

            row.className = rankClass;
            const avgTicket = product.total_revenue / product.sale_count;

            row.innerHTML = `
                <td><span class="rank-badge">${rankBadge}</span>${position}º</td>
                <td>${product.name}</td>
                <td>${product.total_quantity} un.</td>
                <td>R$ ${product.total_revenue.toFixed(2)}</td>
                <td>${product.sale_count}</td>
                <td>R$ ${avgTicket.toFixed(2)}</td>
            `;
        });
    } catch (error) {
        console.error('Error loading top selling products:', error);
        showMessage('Erro ao carregar produtos mais vendidos', 'error');
    }
}