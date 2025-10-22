// reports.js - Funcionalidades de Relatórios com Gráficos e PDF

let stockChart = null;
let topSellingChart = null;
let salesByDayChart = null;
let paymentMethodChart = null;

// Inicialização
document.addEventListener('DOMContentLoaded', async () => {
    // Definir datas padrão
    setDefaultDates();

    // Carregar relatórios iniciais
    await loadStockReport();
    await loadExpiringProducts();
    await loadTopSellingProducts();
    await loadSalesPeriodReport();

    // Event Listeners
    setupEventListeners();
});

function setDefaultDates() {
    const today = new Date().toISOString().split('T')[0];
    const firstDayOfMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];

    document.getElementById('stockDateFilter').value = today;
    document.getElementById('stockEndDate').value = today;
    document.getElementById('stockStartDate').value = firstDayOfMonth;
    document.getElementById('salesPeriodStart').value = firstDayOfMonth;
    document.getElementById('salesPeriodEnd').value = today;
}

function setupEventListeners() {
    // Filtros
    document.getElementById('filterStockBtn').addEventListener('click', loadStockReport);
    document.getElementById('filterExpiryBtn').addEventListener('click', loadExpiringProducts);
    document.getElementById('filterSalesBtn').addEventListener('click', loadTopSellingProducts);
    document.getElementById('filterSalesPeriodBtn').addEventListener('click', loadSalesPeriodReport);

    // Impressão PDF
    document.getElementById('printStockBtn').addEventListener('click', printStockReportPDF);
    document.getElementById('printExpiryBtn').addEventListener('click', printExpiryReportPDF);
    document.getElementById('printSalesBtn').addEventListener('click', printTopSellingPDF);
    document.getElementById('printSalesPeriodBtn').addEventListener('click', printSalesPeriodPDF);
    document.getElementById('printAllReportsBtn').addEventListener('click', printAllReportsPDF);

    // Filtro de período personalizado
    document.getElementById('periodFilter').addEventListener('change', (e) => {
        const customDateRange = document.getElementById('customDateRange');
        if (e.target.value === 'custom') {
            customDateRange.classList.remove('hidden');
        } else {
            customDateRange.classList.add('hidden');
        }
    });
}

// ============ RELATÓRIO DE ESTOQUE ============
async function loadStockReport() {
    try {
        const products = await window.electronAPI.getProducts();

        // Calcular estatísticas
        const totalProducts = products.length;
        const totalStockItems = products.reduce((sum, p) => sum + p.stock, 0);
        const totalStockValue = products.reduce((sum, p) => sum + (p.stock * p.price), 0);
        const lowStockCount = products.filter(p => p.stock < 10).length;

        // Atualizar cards
        const totalProductsEl = document.getElementById('totalProducts');
        const totalStockItemsEl = document.getElementById('totalStockItems');
        const totalStockValueEl = document.getElementById('totalStockValue');
        const lowStockCountEl = document.getElementById('lowStockCount');

        if (totalProductsEl) totalProductsEl.textContent = totalProducts;
        if (totalStockItemsEl) totalStockItemsEl.textContent = totalStockItems;
        if (totalStockValueEl) totalStockValueEl.textContent = formatCurrency(totalStockValue);
        if (lowStockCountEl) lowStockCountEl.textContent = lowStockCount;

        // Preencher tabela
        const tbody = document.querySelector('#stockReportTable tbody');
        tbody.innerHTML = '';

        products.forEach(product => {
            const expiryDate = product.expiry_date ? new Date(product.expiry_date) : null;
            const daysUntilExpiry = expiryDate ? Math.ceil((expiryDate - new Date()) / (1000 * 60 * 60 * 24)) : null;

            let status = '✅ Normal';
            if (product.stock === 0) status = '❌ Sem Estoque';
            else if (product.stock < 10) status = '⚠️ Estoque Baixo';

            if (daysUntilExpiry !== null && daysUntilExpiry < 7) status = '🔴 Vencendo';

            const row = `
                <tr>
                    <td>${product.id}</td>
                    <td>${product.name}</td>
                    <td>${product.category || 'Geral'}</td>
                    <td>${product.stock}</td>
                    <td>${formatCurrency(product.price)}</td>
                    <td>${formatCurrency(product.stock * product.price)}</td>
                    <td>${product.expiry_date ? formatDate(product.expiry_date) : 'N/A'}</td>
                    <td>${status}</td>
                </tr>
            `;
            tbody.innerHTML += row;
        });

        // Criar gráfico por categoria
        createStockByCategoryChart(products);

    } catch (error) {
        console.error('Erro ao carregar relatório de estoque:', error);
        showMessage('Erro ao carregar relatório de estoque', 'error');
    }
}

function createStockByCategoryChart(products) {
    // Agrupar por categoria
    const categories = {};
    products.forEach(p => {
        const cat = p.category || 'Geral';
        if (!categories[cat]) {
            categories[cat] = { quantity: 0, value: 0 };
        }
        categories[cat].quantity += p.stock;
        categories[cat].value += p.stock * p.price;
    });

    const ctx = document.getElementById('stockByCategoryChart');

    if (!ctx) {
        console.error('Elemento stockByCategoryChart não encontrado');
        return;
    }

    if (stockChart) {
        stockChart.destroy();
    }

    stockChart = new Chart(ctx.getContext('2d'), {
        type: 'bar',
        data: {
            labels: Object.keys(categories),
            datasets: [{
                label: 'Quantidade em Estoque',
                data: Object.values(categories).map(c => c.quantity),
                backgroundColor: 'rgba(54, 162, 235, 0.6)',
                borderColor: 'rgba(54, 162, 235, 1)',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                }
            }
        }
    });
}

// ============ PRODUTOS PRÓXIMOS AO VENCIMENTO ============
async function loadExpiringProducts() {
    const days = parseInt(document.getElementById('expiryDaysFilter').value);

    try {
        const products = await window.electronAPI.getProducts();
        const today = new Date();
        const futureDate = new Date(today.getTime() + days * 24 * 60 * 60 * 1000);

        const expiringProducts = products
            .filter(p => {
                if (!p.expiry_date) return false;
                const expiryDate = new Date(p.expiry_date);
                return expiryDate >= today && expiryDate <= futureDate;
            })
            .map(p => {
                const expiryDate = new Date(p.expiry_date);
                const daysRemaining = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24));
                return { ...p, daysRemaining };
            })
            .sort((a, b) => a.daysRemaining - b.daysRemaining);

        const tbody = document.querySelector('#expiringProductsTable tbody');
        tbody.innerHTML = '';

        if (expiringProducts.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty-table-message">Nenhum produto próximo ao vencimento</td></tr>';
            return;
        }

        expiringProducts.forEach(product => {
            let statusClass = '';
            let statusText = '';

            if (product.daysRemaining <= 7) {
                statusClass = 'status-danger';
                statusText = '🔴 Urgente';
            } else if (product.daysRemaining <= 15) {
                statusClass = 'status-warning';
                statusText = '🟡 Atenção';
            } else {
                statusClass = 'status-info';
                statusText = '🟢 Normal';
            }

            const row = `
                <tr>
                    <td>${product.id}</td>
                    <td>${product.name}</td>
                    <td>${product.stock}</td>
                    <td>${formatDate(product.expiry_date)}</td>
                    <td>${product.daysRemaining} dias</td>
                    <td><span class="${statusClass}">${statusText}</span></td>
                </tr>
            `;
            tbody.innerHTML += row;
        });

    } catch (error) {
        console.error('Erro ao carregar produtos próximos ao vencimento:', error);
        showMessage('Erro ao carregar produtos', 'error');
    }
}

// ============ PRODUTOS MAIS VENDIDOS ============
async function loadTopSellingProducts() {
    try {
        const period = document.getElementById('periodFilter').value;
        const sales = await window.electronAPI.getSales();
        const products = await window.electronAPI.getProducts();

        console.log('=== PRODUTOS MAIS VENDIDOS ===');
        console.log('Período selecionado:', period);
        console.log('Total de vendas no banco:', sales.length);
        console.log('Total de produtos cadastrados:', products.length);

        // Filtrar vendas por período
        let filteredSales = filterSalesByPeriod(sales, period);
        console.log('Vendas filtradas por período:', filteredSales.length);

        // Agrupar vendas por produto
        const productSales = {};

        for (const sale of filteredSales) {
            const items = await window.electronAPI.getSaleItems(sale.id);
            console.log(`Venda #${sale.id} tem ${items.length} itens:`, items);

            items.forEach(item => {
                if (!productSales[item.product_id]) {
                    productSales[item.product_id] = {
                        quantity: 0,
                        revenue: 0,
                        salesCount: 0
                    };
                }
                productSales[item.product_id].quantity += item.quantity;
                productSales[item.product_id].revenue += item.quantity * item.price;
                productSales[item.product_id].salesCount++;
            });
        }

        console.log('Produtos agrupados:', productSales);

        console.log('Produtos agrupados:', productSales);

        // Converter para array e ordenar
        const topProducts = Object.entries(productSales)
            .map(([productId, data]) => {
                const product = products.find(p => p.id == productId);
                return {
                    id: productId,
                    name: product ? product.name : 'Produto não encontrado',
                    ...data,
                    avgTicket: data.revenue / data.salesCount
                };
            })
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 10);

        console.log('Top 10 produtos:', topProducts);

        // Preencher tabela
        const tbody = document.querySelector('#topSellingTable tbody');

        if (!tbody) {
            console.error('Elemento #topSellingTable tbody não encontrado');
            return;
        }

        tbody.innerHTML = '';

        if (topProducts.length === 0) {
            tbody.innerHTML = '<tr><td colspan="6" class="empty-table-message">Nenhuma venda no período selecionado</td></tr>';
            return;
        }

        topProducts.forEach((product, index) => {
            const row = `
                <tr>
                    <td>${index + 1}º</td>
                    <td>${product.name}</td>
                    <td>${product.quantity}</td>
                    <td>${formatCurrency(product.revenue)}</td>
                    <td>${product.salesCount}</td>
                    <td>${formatCurrency(product.avgTicket)}</td>
                </tr>
            `;
            tbody.innerHTML += row;
        });

        // Criar gráfico
        createTopSellingChart(topProducts);

    } catch (error) {
        console.error('Erro ao carregar produtos mais vendidos:', error);
        showMessage('Erro ao carregar relatório', 'error');
    }
}

function createTopSellingChart(products) {
    const ctx = document.getElementById('topSellingChart');

    if (!ctx) {
        console.error('Elemento topSellingChart não encontrado');
        return;
    }

    if (topSellingChart) {
        topSellingChart.destroy();
    }

    topSellingChart = new Chart(ctx.getContext('2d'), {
        type: 'bar',
        data: {
            labels: products.map(p => p.name.substring(0, 20)),
            datasets: [{
                label: 'Quantidade Vendida',
                data: products.map(p => p.quantity),
                backgroundColor: 'rgba(75, 192, 192, 0.6)',
                borderColor: 'rgba(75, 192, 192, 1)',
                borderWidth: 2
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                x: {
                    beginAtZero: true,
                    ticks: {
                        precision: 0
                    }
                }
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                }
            }
        }
    });
}// ============ RELATÓRIO DE VENDAS POR PERÍODO ============
async function loadSalesPeriodReport() {
    try {
        const startDate = document.getElementById('salesPeriodStart').value;
        const endDate = document.getElementById('salesPeriodEnd').value;

        console.log('Carregando relatório de vendas - Período:', startDate, 'até', endDate);

        if (!startDate || !endDate) {
            console.warn('Datas não definidas, usando padrão');
            return;
        }

        const sales = await window.electronAPI.getSales();
        console.log('Total de vendas no banco:', sales.length);
        console.log('Primeiras vendas:', sales.slice(0, 3));

        // Filtrar vendas por período
        const filteredSales = sales.filter(sale => {
            // Usar 'date' ao invés de 'created_at'
            const dateField = sale.date || sale.created_at;
            if (!dateField) return false;
            try {
                const saleDate = new Date(dateField);
                if (isNaN(saleDate.getTime())) return false;
                const saleDateStr = saleDate.toISOString().split('T')[0];
                return saleDateStr >= startDate && saleDateStr <= endDate;
            } catch (error) {
                console.error('Erro ao processar data da venda:', error);
                return false;
            }
        });

        console.log('Vendas filtradas no período:', filteredSales.length);

        // Calcular estatísticas
        const totalRevenue = filteredSales.reduce((sum, s) => sum + s.total, 0);
        const totalSalesCount = filteredSales.length;
        const averageTicket = totalSalesCount > 0 ? totalRevenue / totalSalesCount : 0;

        // Calcular total de itens vendidos
        let totalItemsSold = 0;
        for (const sale of filteredSales) {
            const items = await window.electronAPI.getSaleItems(sale.id);
            totalItemsSold += items.reduce((sum, item) => sum + item.quantity, 0);
        }

        // Atualizar cards
        const totalRevenueEl = document.getElementById('totalRevenue');
        const totalSalesCountEl = document.getElementById('totalSalesCount');
        const averageTicketEl = document.getElementById('averageTicket');
        const totalItemsSoldEl = document.getElementById('totalItemsSold');

        if (totalRevenueEl) totalRevenueEl.textContent = formatCurrency(totalRevenue);
        if (totalSalesCountEl) totalSalesCountEl.textContent = totalSalesCount;
        if (averageTicketEl) averageTicketEl.textContent = formatCurrency(averageTicket);
        if (totalItemsSoldEl) totalItemsSoldEl.textContent = totalItemsSold;

        // Criar gráficos
        createSalesByDayChart(filteredSales, startDate, endDate);
        createPaymentMethodChart(filteredSales);

    } catch (error) {
        console.error('Erro ao carregar relatório de vendas:', error);
        showMessage('Erro ao carregar relatório de vendas', 'error');
    }
}

function createSalesByDayChart(sales, startDate, endDate) {
    // Agrupar vendas por dia
    const salesByDay = {};
    const start = new Date(startDate);
    const end = new Date(endDate);

    // Validar datas
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
        console.error('Datas inválidas para o gráfico');
        return;
    }

    // Inicializar todos os dias com 0
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        const dateKey = d.toISOString().split('T')[0];
        salesByDay[dateKey] = 0;
    }

    // Contar vendas por dia
    sales.forEach(sale => {
        // Usar 'date' ao invés de 'created_at'
        const dateField = sale.date || sale.created_at;
        if (!dateField) return;
        try {
            const saleDate = new Date(dateField);
            if (isNaN(saleDate.getTime())) return;
            const dateKey = saleDate.toISOString().split('T')[0];
            if (salesByDay.hasOwnProperty(dateKey)) {
                salesByDay[dateKey] += sale.total;
            }
        } catch (error) {
            console.error('Erro ao processar data da venda para gráfico:', error);
        }
    });

    const ctx = document.getElementById('salesByDayChart');

    if (!ctx) {
        console.error('Elemento salesByDayChart não encontrado');
        return;
    }

    if (salesByDayChart) {
        salesByDayChart.destroy();
    }

    salesByDayChart = new Chart(ctx.getContext('2d'), {
        type: 'line',
        data: {
            labels: Object.keys(salesByDay).map(d => formatDate(d)),
            datasets: [{
                label: 'Vendas (R$)',
                data: Object.values(salesByDay),
                backgroundColor: 'rgba(255, 99, 132, 0.2)',
                borderColor: 'rgba(255, 99, 132, 1)',
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function (value) {
                            return 'R$ ' + value.toFixed(2);
                        }
                    }
                }
            },
            plugins: {
                legend: {
                    display: true,
                    position: 'top'
                }
            }
        }
    });
}

function createPaymentMethodChart(sales) {
    // Agrupar por forma de pagamento
    const paymentMethods = {
        'dinheiro': 0,
        'pix': 0,
        'debito': 0,
        'credito': 0
    };

    sales.forEach(sale => {
        if (paymentMethods.hasOwnProperty(sale.payment_method)) {
            paymentMethods[sale.payment_method] += sale.total;
        }
    });

    const labels = {
        'dinheiro': 'Dinheiro',
        'pix': 'PIX',
        'debito': 'Débito',
        'credito': 'Crédito'
    };

    const ctx = document.getElementById('paymentMethodChart');

    if (!ctx) {
        console.error('Elemento paymentMethodChart não encontrado');
        return;
    }

    if (paymentMethodChart) {
        paymentMethodChart.destroy();
    }

    paymentMethodChart = new Chart(ctx.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: Object.keys(paymentMethods).map(k => labels[k]),
            datasets: [{
                data: Object.values(paymentMethods),
                backgroundColor: [
                    'rgba(75, 192, 192, 0.6)',
                    'rgba(54, 162, 235, 0.6)',
                    'rgba(255, 206, 86, 0.6)',
                    'rgba(153, 102, 255, 0.6)'
                ],
                borderColor: [
                    'rgba(75, 192, 192, 1)',
                    'rgba(54, 162, 235, 1)',
                    'rgba(255, 206, 86, 1)',
                    'rgba(153, 102, 255, 1)'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    display: true,
                    position: 'right'
                },
                tooltip: {
                    callbacks: {
                        label: function (context) {
                            return context.label + ': R$ ' + context.parsed.toFixed(2);
                        }
                    }
                }
            }
        }
    });
}

// ============ FUNÇÕES DE IMPRESSÃO PDF ============
function printStockReportPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // Título
    doc.setFontSize(18);
    doc.text('Relatório de Estoque', 14, 20);

    doc.setFontSize(10);
    doc.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, 14, 28);

    // Estatísticas
    const stats = [
        ['Total de Produtos', document.getElementById('totalProducts').textContent],
        ['Itens em Estoque', document.getElementById('totalStockItems').textContent],
        ['Valor Total', document.getElementById('totalStockValue').textContent],
        ['Estoque Baixo', document.getElementById('lowStockCount').textContent]
    ];

    doc.autoTable({
        startY: 35,
        head: [['Indicador', 'Valor']],
        body: stats,
        theme: 'grid',
        headStyles: { fillColor: [41, 128, 185] }
    });

    // Tabela de produtos
    const table = document.getElementById('stockReportTable');
    const rows = [];

    table.querySelectorAll('tbody tr').forEach(tr => {
        const row = [];
        tr.querySelectorAll('td').forEach(td => row.push(td.textContent));
        rows.push(row);
    });

    doc.autoTable({
        startY: doc.lastAutoTable.finalY + 10,
        head: [['Código', 'Produto', 'Categoria', 'Qtd', 'Preço', 'Total', 'Validade', 'Status']],
        body: rows,
        theme: 'striped',
        headStyles: { fillColor: [41, 128, 185] },
        styles: { fontSize: 8 }
    });

    doc.save('relatorio_estoque.pdf');
    showMessage('PDF gerado com sucesso!', 'success');
}

function printExpiryReportPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text('Produtos Próximos ao Vencimento', 14, 20);

    doc.setFontSize(10);
    doc.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, 14, 28);
    doc.text(`Filtro: ${document.getElementById('expiryDaysFilter').value} dias`, 14, 34);

    const table = document.getElementById('expiringProductsTable');
    const rows = [];

    table.querySelectorAll('tbody tr').forEach(tr => {
        const row = [];
        tr.querySelectorAll('td').forEach(td => row.push(td.textContent));
        if (row.length > 1) rows.push(row);
    });

    doc.autoTable({
        startY: 40,
        head: [['ID', 'Produto', 'Estoque', 'Vencimento', 'Dias', 'Status']],
        body: rows,
        theme: 'striped',
        headStyles: { fillColor: [231, 76, 60] }
    });

    doc.save('produtos_vencimento.pdf');
    showMessage('PDF gerado com sucesso!', 'success');
}

function printTopSellingPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    doc.setFontSize(18);
    doc.text('Produtos Mais Vendidos', 14, 20);

    doc.setFontSize(10);
    doc.text(`Data: ${new Date().toLocaleDateString('pt-BR')}`, 14, 28);
    doc.text(`Período: ${document.getElementById('periodFilter').options[document.getElementById('periodFilter').selectedIndex].text}`, 14, 34);

    const table = document.getElementById('topSellingTable');
    const rows = [];

    table.querySelectorAll('tbody tr').forEach(tr => {
        const row = [];
        tr.querySelectorAll('td').forEach(td => row.push(td.textContent));
        if (row.length > 1) rows.push(row);
    });

    doc.autoTable({
        startY: 40,
        head: [['Pos.', 'Produto', 'Qtd', 'Receita', 'Vendas', 'Ticket']],
        body: rows,
        theme: 'striped',
        headStyles: { fillColor: [46, 204, 113] }
    });

    doc.save('produtos_mais_vendidos.pdf');
    showMessage('PDF gerado com sucesso!', 'success');
}

function printSalesPeriodPDF() {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    const startDate = document.getElementById('salesPeriodStart').value;
    const endDate = document.getElementById('salesPeriodEnd').value;

    doc.setFontSize(18);
    doc.text('Relatório de Vendas', 14, 20);

    doc.setFontSize(10);
    doc.text(`Período: ${formatDate(startDate)} a ${formatDate(endDate)}`, 14, 28);

    const stats = [
        ['Receita Total', document.getElementById('totalRevenue').textContent],
        ['Total de Vendas', document.getElementById('totalSalesCount').textContent],
        ['Ticket Médio', document.getElementById('averageTicket').textContent],
        ['Itens Vendidos', document.getElementById('totalItemsSold').textContent]
    ];

    doc.autoTable({
        startY: 35,
        head: [['Indicador', 'Valor']],
        body: stats,
        theme: 'grid',
        headStyles: { fillColor: [52, 152, 219] }
    });

    doc.save('relatorio_vendas.pdf');
    showMessage('PDF gerado com sucesso!', 'success');
}

async function printAllReportsPDF() {
    try {
        showMessage('Gerando relatório completo... Aguarde.', 'info');

        const { jsPDF } = window.jspdf;
        const doc = new jsPDF();
        let currentY = 20;

        // ============ PÁGINA 1 - CAPA ============
        doc.setFontSize(22);
        doc.setFont(undefined, 'bold');
        doc.text('RELATÓRIOS GERENCIAIS COMPLETOS', 105, currentY, { align: 'center' });
        currentY += 15;

        doc.setFontSize(14);
        doc.setFont(undefined, 'normal');
        doc.text('Lojas de Conveniência', 105, currentY, { align: 'center' });
        currentY += 10;

        doc.setFontSize(12);
        doc.text(`Data: ${new Date().toLocaleString('pt-BR')}`, 105, currentY, { align: 'center' });
        currentY += 40;

        // Resumo geral
        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.text('RESUMO EXECUTIVO', 14, currentY);
        currentY += 10;
        doc.setFont(undefined, 'normal');

        const resumoData = [
            ['Total de Produtos', document.getElementById('totalProducts')?.textContent || '0'],
            ['Itens em Estoque', document.getElementById('totalStockItems')?.textContent || '0'],
            ['Valor do Estoque', document.getElementById('totalStockValue')?.textContent || 'R$ 0,00'],
            ['Produtos em Falta', document.getElementById('lowStockCount')?.textContent || '0'],
            ['Receita Total', document.getElementById('totalRevenue')?.textContent || 'R$ 0,00'],
            ['Total de Vendas', document.getElementById('totalSalesCount')?.textContent || '0'],
            ['Ticket Médio', document.getElementById('averageTicket')?.textContent || 'R$ 0,00'],
            ['Itens Vendidos', document.getElementById('totalItemsSold')?.textContent || '0']
        ];

        doc.autoTable({
            startY: currentY,
            head: [['Indicador', 'Valor']],
            body: resumoData,
            theme: 'grid',
            headStyles: { fillColor: [102, 126, 234], fontSize: 11, fontStyle: 'bold' },
            styles: { fontSize: 10 },
            margin: { left: 14, right: 14 }
        });

        // ============ PÁGINA 2 - RELATÓRIO DE ESTOQUE ============
        doc.addPage();
        currentY = 20;

        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.text('1. RELATÓRIO DE ESTOQUE DETALHADO', 14, currentY);
        currentY += 10;
        doc.setFont(undefined, 'normal');

        // Buscar dados do estoque
        const products = await window.electronAPI.getProducts();

        const stockTableData = products.map(p => [
            p.id,
            p.name,
            p.category || 'Geral',
            p.stock,
            formatCurrency(p.price),
            formatCurrency(p.stock * p.price),
            p.expiry_date ? new Date(p.expiry_date).toLocaleDateString('pt-BR') : '-'
        ]);

        doc.autoTable({
            startY: currentY,
            head: [['ID', 'Produto', 'Categoria', 'Qtd', 'Preço', 'Valor Total', 'Validade']],
            body: stockTableData,
            theme: 'striped',
            headStyles: { fillColor: [102, 126, 234], fontSize: 9, fontStyle: 'bold' },
            styles: { fontSize: 8 },
            margin: { left: 14, right: 14 },
            columnStyles: {
                0: { cellWidth: 15 },
                1: { cellWidth: 45 },
                2: { cellWidth: 30 },
                3: { cellWidth: 20 },
                4: { cellWidth: 25 },
                5: { cellWidth: 25 },
                6: { cellWidth: 25 }
            }
        });

        // ============ PÁGINA 3 - PRODUTOS VENCENDO ============
        doc.addPage();
        currentY = 20;

        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.text('2. PRODUTOS VENCENDO (PRÓXIMOS 30 DIAS)', 14, currentY);
        currentY += 10;
        doc.setFont(undefined, 'normal');

        const expiringProducts = products.filter(p => {
            if (!p.expiry_date) return false;
            const expiryDate = new Date(p.expiry_date);
            const daysUntilExpiry = Math.ceil((expiryDate - new Date()) / (1000 * 60 * 60 * 24));
            return daysUntilExpiry >= 0 && daysUntilExpiry <= 30;
        });

        if (expiringProducts.length > 0) {
            const expiringTableData = expiringProducts.map(p => {
                const expiryDate = new Date(p.expiry_date);
                const daysUntilExpiry = Math.ceil((expiryDate - new Date()) / (1000 * 60 * 60 * 24));
                return [
                    p.name,
                    p.stock,
                    expiryDate.toLocaleDateString('pt-BR'),
                    `${daysUntilExpiry} dias`,
                    daysUntilExpiry < 7 ? '🔴 Urgente' : daysUntilExpiry < 15 ? '⚠️ Atenção' : '✅ Normal'
                ];
            });

            doc.autoTable({
                startY: currentY,
                head: [['Produto', 'Estoque', 'Validade', 'Dias Restantes', 'Status']],
                body: expiringTableData,
                theme: 'grid',
                headStyles: { fillColor: [231, 76, 60], fontSize: 10, fontStyle: 'bold' },
                styles: { fontSize: 9 },
                margin: { left: 14, right: 14 }
            });
        } else {
            doc.setFontSize(11);
            doc.text('Nenhum produto vencendo nos próximos 30 dias.', 14, currentY);
        }

        // ============ PÁGINA 4 - PRODUTOS MAIS VENDIDOS ============
        doc.addPage();
        currentY = 20;

        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.text('3. TOP 10 PRODUTOS MAIS VENDIDOS', 14, currentY);
        currentY += 10;
        doc.setFont(undefined, 'normal');

        // Buscar dados de vendas
        const sales = await window.electronAPI.getSales();
        const productSales = {};

        for (const sale of sales) {
            const items = await window.electronAPI.getSaleItems(sale.id);
            items.forEach(item => {
                if (!productSales[item.product_id]) {
                    productSales[item.product_id] = {
                        quantity: 0,
                        revenue: 0,
                        salesCount: 0
                    };
                }
                productSales[item.product_id].quantity += item.quantity;
                productSales[item.product_id].revenue += item.quantity * item.price;
                productSales[item.product_id].salesCount++;
            });
        }

        const topProducts = Object.entries(productSales)
            .map(([productId, data]) => {
                const product = products.find(p => p.id == productId);
                return {
                    name: product ? product.name : 'Produto não encontrado',
                    ...data,
                    avgTicket: data.revenue / data.salesCount
                };
            })
            .sort((a, b) => b.quantity - a.quantity)
            .slice(0, 10);

        if (topProducts.length > 0) {
            const topProductsTableData = topProducts.map((p, i) => [
                `${i + 1}º`,
                p.name,
                p.quantity,
                formatCurrency(p.revenue),
                p.salesCount,
                formatCurrency(p.avgTicket)
            ]);

            doc.autoTable({
                startY: currentY,
                head: [['Pos.', 'Produto', 'Qtd Vendida', 'Receita', 'Nº Vendas', 'Ticket Médio']],
                body: topProductsTableData,
                theme: 'striped',
                headStyles: { fillColor: [46, 204, 113], fontSize: 10, fontStyle: 'bold' },
                styles: { fontSize: 9 },
                margin: { left: 14, right: 14 }
            });
        } else {
            doc.setFontSize(11);
            doc.text('Nenhuma venda registrada no período.', 14, currentY);
        }

        // ============ PÁGINA 5 - VENDAS POR PERÍODO ============
        doc.addPage();
        currentY = 20;

        doc.setFontSize(16);
        doc.setFont(undefined, 'bold');
        doc.text('4. ANÁLISE DE VENDAS POR PERÍODO', 14, currentY);
        currentY += 10;
        doc.setFont(undefined, 'normal');

        // Agrupar vendas por dia
        const salesByDay = {};
        const salesByPayment = {};

        sales.forEach(sale => {
            const dateField = sale.date || sale.created_at;
            if (dateField) {
                try {
                    const saleDate = new Date(dateField).toISOString().split('T')[0];
                    if (!salesByDay[saleDate]) salesByDay[saleDate] = 0;
                    salesByDay[saleDate] += sale.total;

                    const payment = sale.payment_method || 'Não informado';
                    if (!salesByPayment[payment]) salesByPayment[payment] = 0;
                    salesByPayment[payment] += sale.total;
                } catch (error) {
                    console.error('Erro ao processar venda:', error);
                }
            }
        });

        // Vendas por dia
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.text('Vendas por Dia:', 14, currentY);
        currentY += 8;
        doc.setFont(undefined, 'normal');

        const salesByDayData = Object.entries(salesByDay)
            .sort((a, b) => b[0].localeCompare(a[0]))
            .slice(0, 15)
            .map(([date, total]) => [
                new Date(date).toLocaleDateString('pt-BR'),
                formatCurrency(total)
            ]);

        if (salesByDayData.length > 0) {
            doc.autoTable({
                startY: currentY,
                head: [['Data', 'Valor Total']],
                body: salesByDayData,
                theme: 'grid',
                headStyles: { fillColor: [52, 152, 219], fontSize: 10, fontStyle: 'bold' },
                styles: { fontSize: 9 },
                margin: { left: 14, right: 14 },
                columnStyles: {
                    0: { cellWidth: 50 },
                    1: { cellWidth: 'auto' }
                }
            });

            currentY = doc.lastAutoTable.finalY + 15;
        }

        // Vendas por forma de pagamento
        doc.setFontSize(12);
        doc.setFont(undefined, 'bold');
        doc.text('Vendas por Forma de Pagamento:', 14, currentY);
        currentY += 8;
        doc.setFont(undefined, 'normal');

        const paymentData = Object.entries(salesByPayment).map(([method, total]) => [
            method.charAt(0).toUpperCase() + method.slice(1),
            formatCurrency(total),
            ((total / sales.reduce((sum, s) => sum + s.total, 0)) * 100).toFixed(1) + '%'
        ]);

        doc.autoTable({
            startY: currentY,
            head: [['Forma de Pagamento', 'Total', 'Percentual']],
            body: paymentData,
            theme: 'grid',
            headStyles: { fillColor: [155, 89, 182], fontSize: 10, fontStyle: 'bold' },
            styles: { fontSize: 9 },
            margin: { left: 14, right: 14 }
        });

        // Rodapé em todas as páginas
        const pageCount = doc.internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(150);
            doc.text(
                `Página ${i} de ${pageCount} - Gerado em ${new Date().toLocaleString('pt-BR')}`,
                105,
                285,
                { align: 'center' }
            );
        }

        doc.save(`Relatorio_Completo_${new Date().toLocaleDateString('pt-BR').replace(/\//g, '-')}.pdf`);
        showMessage('✅ Relatório completo gerado com sucesso!', 'success');

    } catch (error) {
        console.error('Erro ao gerar relatório completo:', error);
        showMessage('Erro ao gerar relatório completo', 'error');
    }
}

// ============ FUNÇÕES AUXILIARES ============
function filterSalesByPeriod(sales, period) {
    console.log('Filtrando vendas por período:', period);

    const now = new Date();
    let startDate;

    switch (period) {
        case 'all':
            console.log('Retornando todas as vendas');
            return sales;

        case 'today':
            startDate = new Date(now.setHours(0, 0, 0, 0));
            console.log('Filtrando vendas de hoje:', startDate);
            break;

        case 'week':
            startDate = new Date(now.setDate(now.getDate() - 7));
            console.log('Filtrando vendas dos últimos 7 dias:', startDate);
            break;

        case 'month':
            startDate = new Date(now.setMonth(now.getMonth() - 1));
            console.log('Filtrando vendas do último mês:', startDate);
            break;

        case 'custom':
            const start = document.getElementById('startDate').value;
            const end = document.getElementById('endDate').value;
            console.log('Filtrando vendas personalizadas:', start, 'até', end);

            if (!start || !end) {
                console.warn('Datas customizadas não definidas');
                return sales;
            }

            return sales.filter(sale => {
                const dateField = sale.date || sale.created_at;
                if (!dateField) return false;
                try {
                    const saleDate = new Date(dateField).toISOString().split('T')[0];
                    return saleDate >= start && saleDate <= end;
                } catch (error) {
                    console.error('Erro ao processar data:', error);
                    return false;
                }
            });

        default:
            console.log('Período não reconhecido, retornando todas as vendas');
            return sales;
    }

    // Filtro por data de início
    const filtered = sales.filter(sale => {
        const dateField = sale.date || sale.created_at;
        if (!dateField) return false;
        try {
            return new Date(dateField) >= startDate;
        } catch (error) {
            console.error('Erro ao processar data:', error);
            return false;
        }
    });

    console.log('Vendas após filtro:', filtered.length);
    return filtered;
}

function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', {
        style: 'currency',
        currency: 'BRL'
    }).format(value);
}

function formatDate(dateString) {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return date.toLocaleDateString('pt-BR');
}

function showMessage(message, type) {
    // Implementar notificação visual
    console.log(`[${type.toUpperCase()}] ${message}`);

    // Criar elemento de notificação
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 15px 25px;
        background: ${type === 'success' ? '#27ae60' : type === 'error' ? '#e74c3c' : '#3498db'};
        color: white;
        border-radius: 5px;
        box-shadow: 0 2px 10px rgba(0,0,0,0.2);
        z-index: 10000;
        animation: slideIn 0.3s ease;
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}
