const { contextBridge, ipcRenderer, shell } = require('electron')

contextBridge.exposeInMainWorld('electronAPI', {
    // Customer operations
    getCustomers: () => ipcRenderer.invoke('get-customers'),
    createCustomer: (customer) => ipcRenderer.invoke('create-customer', customer),
    updateCustomer: (id, customer) => ipcRenderer.invoke('update-customer', id, customer),
    deleteCustomer: (id) => ipcRenderer.invoke('delete-customer', id),

    // Product operations
    getProducts: () => ipcRenderer.invoke('get-products'),
    createProduct: (product) => ipcRenderer.invoke('create-product', product),
    updateProduct: (id, product) => ipcRenderer.invoke('update-product', id, product),
    deleteProduct: (id) => ipcRenderer.invoke('delete-product', id),

    // Sale operations
    createSale: (sale) => ipcRenderer.invoke('create-sale', sale),
    getSales: () => ipcRenderer.invoke('get-sales'),
    getSaleItems: (saleId) => ipcRenderer.invoke('get-sale-items', saleId),

    // Window management
    openCustomersWindow: () => ipcRenderer.invoke('open-customers-window'),
    openProductsWindow: () => ipcRenderer.invoke('open-products-window'),
    openSalesWindow: () => ipcRenderer.invoke('open-sales-window'),
    openReportsWindow: () => ipcRenderer.invoke('open-reports-window'),
    openAboutWindow: () => ipcRenderer.invoke('open-about-window'),

    // Report operations
    getExpiringProducts: (days) => ipcRenderer.invoke('get-expiring-products', days),
    getTopSellingProducts: (startDate, endDate) => ipcRenderer.invoke('get-top-selling-products', startDate, endDate),

    // External utilities
    openExternal: (url) => ipcRenderer.invoke('open-external', url)
})