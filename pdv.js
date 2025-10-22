// PDV - Sistema de Ponto de Venda
let saleItems = []; // Array para armazenar itens da venda
let allProducts = []; // Cache de produtos

// Função global para buscar código de barras manualmente
window.searchBarcode = function () {
    const barcodeInput = document.getElementById('barcodeScanner');
    const barcode = barcodeInput.value.trim();

    console.log('Busca manual acionada. Código:', barcode);

    if (barcode) {
        addProductByBarcode(barcode);
        barcodeInput.value = '';
        barcodeInput.focus();
    } else {
        showMessage('Digite um código de barras', 'error');
    }
}

// Inicializar PDV
async function initPDV() {
    // Carregar customers se a função existir (do renderer.js)
    if (typeof loadCustomersForSales === 'function') {
        await loadCustomersForSales();
    }

    await loadAllProducts();
    await loadPDVSales();
    setupPDVListeners();
}

// Carregar todos os produtos
async function loadAllProducts() {
    try {
        allProducts = await window.electronAPI.getProducts();
    } catch (error) {
        console.error('Error loading products:', error);
        showMessage('Erro ao carregar produtos', 'error');
    }
}

// Configurar event listeners
function setupPDVListeners() {
    // Barcode Scanner
    const barcodeInput = document.getElementById('barcodeScanner');
    if (barcodeInput) {
        let scannerBuffer = '';
        let lastKeyTime = Date.now();

        barcodeInput.addEventListener('keydown', (e) => {
            const currentTime = Date.now();
            const timeDiff = currentTime - lastKeyTime;

            // Scanner detection (< 30ms between chars)
            if (timeDiff < 30 && e.key.length === 1) {
                scannerBuffer += e.key;
            } else if (timeDiff > 100) {
                scannerBuffer = e.key.length === 1 ? e.key : '';
            }

            lastKeyTime = currentTime;

            // Enter key - process barcode
            if (e.key === 'Enter') {
                e.preventDefault();

                const barcode = scannerBuffer.length >= 8 ? scannerBuffer : barcodeInput.value.trim();

                console.log('Enter pressionado. Scanner buffer:', scannerBuffer, 'Input value:', barcodeInput.value, 'Usando:', barcode);

                if (barcode) {
                    addProductByBarcode(barcode);
                    barcodeInput.value = '';
                }

                scannerBuffer = '';
            }
        });

        // Manual input (quando sai do campo)
        barcodeInput.addEventListener('blur', () => {
            const barcode = barcodeInput.value.trim();
            if (barcode) {
                console.log('Blur event - processando código:', barcode);
                addProductByBarcode(barcode);
                barcodeInput.value = '';
            }
        });

        // Permitir busca com botão ou clique
        barcodeInput.addEventListener('keyup', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                const barcode = barcodeInput.value.trim();
                if (barcode) {
                    console.log('KeyUp Enter - processando código:', barcode);
                    addProductByBarcode(barcode);
                    barcodeInput.value = '';
                }
            }
        });

        // Focus automático quando a página carregar
        setTimeout(() => {
            barcodeInput.focus();
        }, 100);
    }

    // Busca de Produto por Nome
    const productSearchInput = document.getElementById('productSearch');
    const suggestionsDiv = document.getElementById('productSuggestions');

    if (productSearchInput && suggestionsDiv) {
        let searchTimeout;

        productSearchInput.addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            const searchTerm = e.target.value.trim().toLowerCase();

            if (searchTerm.length < 2) {
                suggestionsDiv.classList.remove('active');
                suggestionsDiv.innerHTML = '';
                return;
            }

            searchTimeout = setTimeout(() => {
                searchProducts(searchTerm, suggestionsDiv);
            }, 300); // Delay de 300ms para evitar muitas buscas
        });

        // Fechar sugestões ao clicar fora
        document.addEventListener('click', (e) => {
            if (!productSearchInput.contains(e.target) && !suggestionsDiv.contains(e.target)) {
                suggestionsDiv.classList.remove('active');
            }
        });

        // Limpar ao pressionar ESC
        productSearchInput.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                suggestionsDiv.classList.remove('active');
                productSearchInput.value = '';
            }
        });
    }

    // Finalizar Venda
    const finalizeSaleBtn = document.getElementById('finalizeSaleBtn');
    if (finalizeSaleBtn) {
        finalizeSaleBtn.addEventListener('click', finalizeSale);
    }

    // Cancelar Venda
    const cancelSaleBtn = document.getElementById('cancelSaleBtn');
    if (cancelSaleBtn) {
        cancelSaleBtn.addEventListener('click', cancelSale);
    }
}

// Buscar produtos por nome
function searchProducts(searchTerm, suggestionsDiv) {
    const filteredProducts = allProducts.filter(p =>
        p.name.toLowerCase().includes(searchTerm)
    ).slice(0, 10); // Limitar a 10 resultados

    if (filteredProducts.length === 0) {
        suggestionsDiv.innerHTML = '<div class="no-suggestions">Nenhum produto encontrado</div>';
        suggestionsDiv.classList.add('active');
        return;
    }

    suggestionsDiv.innerHTML = filteredProducts.map(product => {
        const stockStatus = product.stock > 0 ? `${product.stock} em estoque` : 'SEM ESTOQUE';
        const stockClass = product.stock > 0 ? 'suggestion-stock' : 'suggestion-stock';

        return `
            <div class="suggestion-item" data-product-id="${product.id}">
                <div>
                    <div class="suggestion-name">${product.name}</div>
                    <div class="suggestion-info">
                        <span class="${stockClass}">${stockStatus}</span>
                        <span>Cód: ${product.barcode || 'N/A'}</span>
                    </div>
                </div>
                <div class="suggestion-price">${formatCurrency(product.price)}</div>
            </div>
        `;
    }).join('');

    suggestionsDiv.classList.add('active');

    // Adicionar event listeners aos itens de sugestão
    const suggestionItems = suggestionsDiv.querySelectorAll('.suggestion-item');
    suggestionItems.forEach(item => {
        item.addEventListener('click', function () {
            const productId = parseInt(this.getAttribute('data-product-id'));
            selectProductFromSearch(productId);
        });
    });
}

// Selecionar produto da busca
function selectProductFromSearch(productId) {
    const product = allProducts.find(p => p.id === productId);

    if (!product) {
        showMessage('Produto não encontrado', 'error');
        return;
    }

    if (product.stock <= 0) {
        showMessage(`Produto "${product.name}" sem estoque disponível`, 'error');
        return;
    }

    // Adicionar produto ao carrinho
    addItemToSale(product);
    updateScannerStatus(`✅ ${product.name} adicionado!`, 'success');

    // Limpar campo de busca e fechar sugestões
    const productSearchInput = document.getElementById('productSearch');
    const suggestionsDiv = document.getElementById('productSuggestions');

    if (productSearchInput) productSearchInput.value = '';
    if (suggestionsDiv) {
        suggestionsDiv.classList.remove('active');
        suggestionsDiv.innerHTML = '';
    }

    // Focar no campo de código de barras
    const barcodeInput = document.getElementById('barcodeScanner');
    if (barcodeInput) barcodeInput.focus();
}

// Adicionar produto por código de barras
async function addProductByBarcode(barcode) {
    // Limpar e normalizar o código de barras
    const normalizedBarcode = String(barcode).trim();

    console.log('Procurando produto com código:', normalizedBarcode);
    console.log('Produtos disponíveis:', allProducts.map(p => ({ id: p.id, name: p.name, barcode: p.barcode })));

    // Buscar produto - comparar como string
    const product = allProducts.find(p => String(p.barcode).trim() === normalizedBarcode);

    if (!product) {
        showMessage('Produto não encontrado com código: ' + normalizedBarcode, 'error');
        updateScannerStatus('Produto não encontrado!', 'error');

        // Log para debug
        console.error('Produto não encontrado. Códigos disponíveis:', allProducts.map(p => p.barcode));
        return;
    }

    if (product.stock <= 0) {
        showMessage(`Produto "${product.name}" sem estoque disponível`, 'error');
        updateScannerStatus('Sem estoque!', 'error');
        return;
    }

    addItemToSale(product);
    updateScannerStatus(`✅ ${product.name} adicionado!`, 'success');
}

// Adicionar item à venda
function addItemToSale(product) {
    // Verificar se produto já está na lista
    const existingItem = saleItems.find(item => item.productId === product.id);

    if (existingItem) {
        // Incrementar quantidade se já existe
        if (existingItem.quantity < product.stock) {
            existingItem.quantity++;
            existingItem.total = existingItem.quantity * existingItem.price;
        } else {
            showMessage(`Estoque insuficiente para "${product.name}"`, 'error');
            return;
        }
    } else {
        // Adicionar novo item
        saleItems.push({
            productId: product.id,
            name: product.name,
            price: product.price,
            quantity: 1,
            total: product.price,
            stock: product.stock
        });
    }

    renderSaleItems();
    updateTotals();
}

// Renderizar lista de itens
function renderSaleItems() {
    const tbody = document.querySelector('#saleItemsTable tbody');
    tbody.innerHTML = '';

    if (saleItems.length === 0) {
        tbody.innerHTML = '<tr><td colspan="5" class="empty-cart-message">Carrinho vazio - Escaneie um produto</td></tr>';
        return;
    }

    saleItems.forEach((item, index) => {
        const row = tbody.insertRow();
        row.innerHTML = `
            <td class="item-name">${item.name}</td>
            <td class="item-quantity">
                <div class="quantity-controls">
                    <button class="quantity-btn quantity-decrease" data-index="${index}">-</button>
                    <span class="quantity-value">${item.quantity}</span>
                    <button class="quantity-btn quantity-increase" data-index="${index}">+</button>
                </div>
            </td>
            <td class="item-price">R$ ${item.price.toFixed(2)}</td>
            <td class="item-total">R$ ${item.total.toFixed(2)}</td>
            <td>
                <button class="btn btn-sm btn-danger btn-remove-item" data-index="${index}" title="Remover item">
                    <span>🗑️</span>
                </button>
            </td>
        `;
    });

    // Adicionar event listeners após renderizar
    document.querySelectorAll('.quantity-decrease').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.getAttribute('data-index'));
            decreaseQuantity(index);
        });
    });

    document.querySelectorAll('.quantity-increase').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.getAttribute('data-index'));
            increaseQuantity(index);
        });
    });

    document.querySelectorAll('.btn-remove-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const index = parseInt(btn.getAttribute('data-index'));
            removeItem(index);
        });
    });
}

// Aumentar quantidade
window.increaseQuantity = function (index) {
    const item = saleItems[index];
    if (item.quantity < item.stock) {
        item.quantity++;
        item.total = item.quantity * item.price;
        renderSaleItems();
        updateTotals();
    } else {
        showMessage('Estoque insuficiente', 'error');
    }
}

// Diminuir quantidade
window.decreaseQuantity = function (index) {
    const item = saleItems[index];
    if (item.quantity > 1) {
        item.quantity--;
        item.total = item.quantity * item.price;
        renderSaleItems();
        updateTotals();
    }
}

// Remover item
window.removeItem = function (index) {
    saleItems.splice(index, 1);
    renderSaleItems();
    updateTotals();
    showMessage('Item removido', 'success');
}

// Atualizar totais
function updateTotals() {
    const subtotal = saleItems.reduce((sum, item) => sum + item.total, 0);

    document.getElementById('saleSubtotal').textContent = subtotal.toFixed(2).replace('.', ',');
    document.getElementById('saleTotal').textContent = subtotal.toFixed(2).replace('.', ',');
}

// Atualizar status do scanner
function updateScannerStatus(message, type = 'success') {
    const status = document.getElementById('pdvScannerStatus');
    if (!status) return;

    const originalHTML = status.innerHTML;
    const icon = type === 'success' ? '✅' : '❌';
    const bgColor = type === 'success'
        ? 'linear-gradient(135deg, #28a745 0%, #20c997 100%)'
        : 'linear-gradient(135deg, #e74c3c 0%, #c0392b 100%)';

    status.innerHTML = `<span class="scanner-icon">${icon}</span><span class="scanner-text">${message}</span>`;
    status.style.background = bgColor;

    setTimeout(() => {
        status.innerHTML = originalHTML;
        status.style.background = '';
    }, 3000);
}

// Finalizar venda
async function finalizeSale() {
    if (saleItems.length === 0) {
        showMessage('Adicione produtos antes de finalizar a venda', 'error');
        return;
    }

    const customerId = document.getElementById('saleCustomer').value;
    // Cliente é opcional - só obrigatório para entregas

    const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked').value;
    const total = saleItems.reduce((sum, item) => sum + item.total, 0);

    try {
        // Verificar estoque antes de finalizar
        for (const item of saleItems) {
            const product = allProducts.find(p => p.id === item.productId);
            if (product.stock < item.quantity) {
                showMessage(`Estoque insuficiente para "${item.name}"`, 'error');
                return;
            }
        }

        // Criar venda
        // Criar venda
        const sale = {
            customer_id: customerId ? parseInt(customerId) : null,
            total: total,
            payment_method: paymentMethod,
            items: saleItems.map(item => ({
                product_id: item.productId,
                quantity: item.quantity,
                price: item.price
            }))
        };

        await window.electronAPI.createSale(sale);

        // Atualizar estoque
        for (const item of saleItems) {
            const product = allProducts.find(p => p.id === item.productId);
            const newStock = product.stock - item.quantity;
            await window.electronAPI.updateProduct(item.productId, {
                ...product,
                stock: newStock
            });
        }

        // Gerar cupom
        printReceipt(sale, customerId);

        // Limpar venda
        saleItems = [];
        renderSaleItems();
        updateTotals();
        document.getElementById('saleCustomer').value = '';
        document.querySelector('input[name="paymentMethod"][value="dinheiro"]').checked = true;

        // Recarregar dados
        await loadAllProducts();
        await loadPDVSales();

        showMessage('✅ Venda finalizada com sucesso!', 'success');
        document.getElementById('barcodeScanner').focus();

    } catch (error) {
        console.error('Error finalizing sale:', error);
        showMessage('Erro ao finalizar venda', 'error');
    }
}

// Cancelar venda
function cancelSale() {
    if (saleItems.length > 0) {
        if (!confirm('Deseja realmente cancelar esta venda?')) {
            return;
        }
    }

    saleItems = [];
    renderSaleItems();
    updateTotals();
    document.getElementById('saleCustomer').value = '';
    document.querySelector('input[name="paymentMethod"][value="dinheiro"]').checked = true;
    showMessage('Venda cancelada', 'success');
    document.getElementById('barcodeScanner').focus();
}

// Imprimir cupom
function printReceipt(sale, customerId) {
    const printWindow = window.open('', '_blank', 'width=400,height=700');

    // Cliente é opcional
    let customer = 'CONSUMIDOR';
    if (customerId) {
        const customerOption = document.querySelector(`#saleCustomer option[value="${customerId}"]`);
        if (customerOption) {
            customer = customerOption.textContent.toUpperCase();
        }
    }

    const paymentLabels = {
        'dinheiro': 'Dinheiro',
        'pix': 'PIX',
        'debito': 'Cartão Débito',
        'credito': 'Cartão Crédito'
    };

    const now = new Date();
    const dateStr = now.toLocaleDateString('pt-BR');
    const timeStr = now.toLocaleTimeString('pt-BR');

    // Gerar número do cupom e código de transação
    const cupomNumber = String(sale.id || Date.now()).padStart(6, '0');
    const transactionCode = String(Date.now());

    // Calcular subtotal (sem impostos separados)
    const subtotal = sale.total;
    const troco = 0; // Pode ser calculado se necessário

    let itemsHTML = '';
    let itemNumber = 0;

    sale.items.forEach(item => {
        itemNumber++;
        const product = allProducts.find(p => p.id === item.product_id);
        const productName = product ? product.name : 'Produto';
        const unitPrice = item.price.toFixed(2).replace('.', ',');
        const itemTotal = (item.quantity * item.price).toFixed(2).replace('.', ',');
        const productCode = String(product ? product.id : itemNumber).padStart(3, '0');

        itemsHTML += `
            <tr class="item-row">
                <td class="item-cod">${productCode}</td>
                <td class="item-qty">${item.quantity}</td>
                <td class="item-desc">${productName}</td>
                <td class="item-price">R$ ${unitPrice}</td>
                <td class="item-total">R$ ${itemTotal}</td>
            </tr>
        `;
    });

    const printContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8">
            <title>Cupom Fiscal</title>
            <style>
                * {
                    margin: 0;
                    padding: 0;
                    box-sizing: border-box;
                }
                body {
                    font-family: Arial, sans-serif;
                    padding: 15px;
                    font-size: 11px;
                    line-height: 1.4;
                    background: white;
                    color: #000;
                    width: 80mm;
                    margin: 0 auto;
                }
                .receipt {
                    max-width: 80mm;
                }
                .company-name {
                    font-size: 16px;
                    font-weight: bold;
                    text-align: center;
                    margin-bottom: 8px;
                }
                .company-info {
                    font-size: 10px;
                    text-align: center;
                    line-height: 1.4;
                    margin-bottom: 2px;
                }
                .divider {
                    border-top: 1px solid #000;
                    margin: 10px 0;
                }
                .section-title {
                    font-weight: bold;
                    font-size: 13px;
                    margin: 10px 0 5px 0;
                    text-align: center;
                }
                .section-subtitle {
                    font-size: 10px;
                    text-align: center;
                    margin-bottom: 10px;
                    color: #666;
                }
                .info-line {
                    font-size: 10px;
                    margin: 3px 0;
                }
                .items-section {
                    margin: 10px 0;
                }
                .items-title {
                    font-weight: bold;
                    font-size: 11px;
                    margin-bottom: 8px;
                }
                .items-table {
                    width: 100%;
                    border-collapse: collapse;
                    margin: 5px 0;
                    font-size: 10px;
                }
                .items-table th {
                    text-align: left;
                    font-weight: bold;
                    padding: 5px 2px;
                    border-bottom: 1px solid #000;
                    border-top: 1px solid #000;
                }
                .items-table .item-row td {
                    padding: 5px 2px;
                    vertical-align: top;
                }
                .item-cod {
                    width: 15%;
                    text-align: center;
                }
                .item-qty {
                    width: 10%;
                    text-align: center;
                }
                .item-desc {
                    width: 40%;
                }
                .item-price {
                    width: 17.5%;
                    text-align: right;
                }
                .item-total {
                    width: 17.5%;
                    text-align: right;
                }
                .summary-section {
                    margin: 10px 0;
                    font-size: 11px;
                    font-weight: bold;
                }
                .summary-line {
                    display: flex;
                    justify-content: space-between;
                    margin: 5px 0;
                }
                .payment-section {
                    margin: 10px 0;
                    font-size: 11px;
                }
                .payment-line {
                    display: flex;
                    justify-content: space-between;
                    margin: 3px 0;
                }
                .transaction-code {
                    text-align: center;
                    font-size: 10px;
                    margin: 10px 0;
                }
                .footer {
                    text-align: center;
                    font-size: 11px;
                    margin-top: 15px;
                }
                .footer-line {
                    margin: 3px 0;
                }
                .footer-bold {
                    font-weight: bold;
                    margin-bottom: 5px;
                }
                .footer-small {
                    font-size: 10px;
                    margin-top: 5px;
                }
                @media print {
                    body { 
                        padding: 10px;
                        margin: 0;
                        width: 80mm;
                    }
                    .receipt {
                        max-width: 80mm;
                        width: 100%;
                    }
                    * {
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                }
            </style>
        </head>
        <body>
            <div class="receipt">
                <!-- Cabeçalho da Empresa -->
                <div class="company-name">LOJA DE CONVENIÊNCIA</div>
                <div class="company-info">Rua das Flores, 123</div>
                <div class="company-info">Centro - Cidade/UF - CEP: 12345-678</div>
                <div class="company-info">Tel: (11) 1234-5678</div>
                <div class="company-info">CNPJ: 12.345.678/0001-90</div>
                <div class="company-info">IE: 123.456.789.123</div>
                <div class="company-info">IM: 12345678</div>

                <div class="divider"></div>
                
                <!-- Título do Cupom -->
                <div class="section-title">CUPOM FISCAL</div>
                <div class="section-subtitle">Não é documento fiscal</div>

                <div class="divider"></div>

                <!-- Data, Hora e Cupom -->
                <div class="info-line">Data: ${dateStr}</div>
                <div class="info-line">Hora: ${timeStr}</div>
                <div class="info-line">Cupom: ${cupomNumber}</div>

                <div class="divider"></div>
                
                <!-- Tabela de Itens -->
                <div class="items-title">Itens:</div>
                <table class="items-table">
                    <thead>
                        <tr>
                            <th class="item-cod">Código</th>
                            <th class="item-qty">Qtd</th>
                            <th class="item-desc">Descrição</th>
                            <th class="item-price">Vl. Unitário</th>
                            <th class="item-total">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${itemsHTML}
                    </tbody>
                </table>

                <div class="divider"></div>

                <!-- Resumo de Valores -->
                <div class="summary-section">
                    <div class="summary-line">
                        <span>Subtotal:</span>
                        <span>R$ ${subtotal.toFixed(2).replace('.', ',')}</span>
                    </div>
                    <div class="summary-line">
                        <span>Total:</span>
                        <span>R$ ${sale.total.toFixed(2).replace('.', ',')}</span>
                    </div>
                </div>

                <div class="divider"></div>

                <!-- Forma de Pagamento -->
                <div class="payment-section">
                    <div class="payment-line">
                        <span>Forma de Pagamento:</span>
                        <span>${paymentLabels[sale.payment_method]}</span>
                    </div>
                    <div class="payment-line">
                        <span>Valor Pago:</span>
                        <span>R$ ${sale.total.toFixed(2).replace('.', ',')}</span>
                    </div>
                    <div class="payment-line">
                        <span>Troco:</span>
                        <span>R$ ${troco.toFixed(2).replace('.', ',')}</span>
                    </div>
                </div>

                <div class="divider"></div>

                <!-- Código de Transação -->
                <div class="transaction-code">
                    Código de Transação: ${transactionCode}
                </div>

                <div class="divider"></div>

                <!-- Rodapé -->
                <div class="footer">
                    <div class="footer-bold">OBRIGADO PELA PREFERÊNCIA!</div>
                    <div class="footer-line">Volte Sempre</div>
                    <div class="footer-small">www.lojadeconveniencia.com.br</div>
                </div>
            </div>
        </body>
        </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();

    // Aguardar carregamento completo e renderização antes de imprimir
    setTimeout(() => {
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
        }, 800);
    }, 300);
}

// Carregar histórico de vendas
async function loadPDVSales() {
    try {
        const sales = await window.electronAPI.getSales();
        const tbody = document.querySelector('#salesTable tbody');
        tbody.innerHTML = '';

        if (sales.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty-table-message">Nenhuma venda realizada</td></tr>';
            return;
        }

        const paymentLabels = {
            'dinheiro': '💵 Dinheiro',
            'pix': '📱 PIX',
            'debito': '💳 Débito',
            'credito': '💳 Crédito'
        };

        sales.forEach(sale => {
            const row = tbody.insertRow();
            row.innerHTML = `
                <td>${sale.id}</td>
                <td>${sale.customer_name || 'Cliente não encontrado'}</td>
                <td>${new Date(sale.date).toLocaleDateString('pt-BR')} ${new Date(sale.date).toLocaleTimeString('pt-BR')}</td>
                <td>${paymentLabels[sale.payment_method] || sale.payment_method}</td>
                <td>R$ ${sale.total.toFixed(2)}</td>
                <td>
                    <button class="btn btn-sm btn-primary btn-view-details" data-sale-id="${sale.id}" title="Ver detalhes">
                        <span>👁️</span>
                    </button>
                </td>
            `;
        });

        // Adicionar event listeners para os botões de detalhes
        document.querySelectorAll('.btn-view-details').forEach(btn => {
            btn.addEventListener('click', () => {
                const saleId = parseInt(btn.getAttribute('data-sale-id'));
                viewSaleDetails(saleId);
            });
        });
    } catch (error) {
        console.error('Error loading sales:', error);
        showMessage('Erro ao carregar vendas', 'error');
    }
}

// Ver detalhes da venda
window.viewSaleDetails = async function (saleId) {
    console.log('ViewSaleDetails chamado para venda:', saleId);

    try {
        // Garantir que produtos estão carregados
        if (allProducts.length === 0) {
            console.log('Carregando produtos...');
            await loadAllProducts();
        }

        const sales = await window.electronAPI.getSales();
        console.log('Vendas carregadas:', sales.length);

        const sale = sales.find(s => s.id === saleId);
        console.log('Venda encontrada:', sale);

        if (!sale) {
            showMessage('Venda não encontrada', 'error');
            return;
        }

        // Buscar itens da venda
        const saleItems = await window.electronAPI.getSaleItems(saleId);
        console.log('Itens da venda:', saleItems);

        let itemsHTML = '';
        let total = 0;

        for (const item of saleItems) {
            const product = allProducts.find(p => p.id === item.product_id);
            const productName = product ? product.name : 'Produto não encontrado';
            const itemTotal = item.quantity * item.price;
            total += itemTotal;

            itemsHTML += `
                <tr>
                    <td>${productName}</td>
                    <td class="text-center">${item.quantity}</td>
                    <td class="text-right">R$ ${item.price.toFixed(2)}</td>
                    <td class="text-right item-total-cell">R$ ${itemTotal.toFixed(2)}</td>
                </tr>
            `;
        }

        const paymentLabels = {
            'dinheiro': '💵 Dinheiro',
            'pix': '📱 PIX',
            'debito': '💳 Débito',
            'credito': '💳 Crédito'
        };

        // Criar modal para mostrar detalhes
        const modal = document.createElement('div');
        modal.className = 'sale-details-modal';
        modal.innerHTML = `
            <div class="modal-overlay"></div>
            <div class="modal-content">
                <div class="modal-header">
                    <h2>Detalhes da Venda #${saleId}</h2>
                    <button class="btn-close">✕</button>
                </div>
                <div class="modal-body">
                    <div class="sale-info">
                        <div class="info-row">
                            <span class="info-label">Cliente:</span>
                            <span class="info-value">${sale.customer_name || 'Não informado'}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Data:</span>
                            <span class="info-value">${new Date(sale.date).toLocaleDateString('pt-BR')} às ${new Date(sale.date).toLocaleTimeString('pt-BR')}</span>
                        </div>
                        <div class="info-row">
                            <span class="info-label">Pagamento:</span>
                            <span class="info-value">${paymentLabels[sale.payment_method] || sale.payment_method}</span>
                        </div>
                    </div>
                    <h3 class="modal-section-title">Itens da Venda</h3>
                    <table class="items-table">
                        <thead>
                            <tr>
                                <th>Produto</th>
                                <th class="text-center">Qtd</th>
                                <th class="text-right">Preço Unit.</th>
                                <th class="text-right">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${itemsHTML}
                        </tbody>
                        <tfoot>
                            <tr class="total-row">
                                <td colspan="3" class="text-right total-label">TOTAL:</td>
                                <td class="text-right total-value">R$ ${total.toFixed(2)}</td>
                            </tr>
                        </tfoot>
                    </table>
                </div>
                <div class="modal-footer">
                    <button class="btn btn-secondary btn-modal-close">Fechar</button>
                    <button class="btn btn-primary btn-reprint" data-sale-id="${saleId}">🖨️ Reimprimir Cupom</button>
                </div>
            </div>
        `;

        console.log('Adicionando modal ao body...');
        document.body.appendChild(modal);

        // Adicionar event listeners após adicionar ao DOM
        const overlay = modal.querySelector('.modal-overlay');
        const closeBtn = modal.querySelector('.btn-close');
        const closeBtnFooter = modal.querySelector('.btn-modal-close');
        const reprintBtn = modal.querySelector('.btn-reprint');

        // Fechar ao clicar no overlay
        overlay.addEventListener('click', () => {
            modal.remove();
        });

        // Fechar ao clicar no X
        closeBtn.addEventListener('click', () => {
            modal.remove();
        });

        // Fechar ao clicar no botão Fechar
        closeBtnFooter.addEventListener('click', () => {
            modal.remove();
        });

        // Reimprimir cupom
        reprintBtn.addEventListener('click', () => {
            const sId = reprintBtn.getAttribute('data-sale-id');
            reprintReceipt(parseInt(sId));
        });

        console.log('Modal adicionado com sucesso!');


    } catch (error) {
        console.error('Error viewing sale details:', error);
        showMessage('Erro ao carregar detalhes da venda: ' + error.message, 'error');
    }
}

// Reimprimir cupom
window.reprintReceipt = async function (saleId) {
    try {
        const sales = await window.electronAPI.getSales();
        const sale = sales.find(s => s.id === saleId);

        if (!sale) {
            showMessage('Venda não encontrada', 'error');
            return;
        }

        const saleItems = await window.electronAPI.getSaleItems(saleId);
        sale.items = saleItems;

        printReceipt(sale, sale.customer_id);
        showMessage('Cupom reenviado para impressão', 'success');
    } catch (error) {
        console.error('Error reprinting receipt:', error);
        showMessage('Erro ao reimprimir cupom', 'error');
    }
}

// Formatar valor para moeda
function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value || 0);
}

// Inicializar quando a página carregar
if (document.getElementById('salesTable')) {
    initPDV();
}
