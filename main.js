const { app, BrowserWindow, ipcMain, Menu } = require('electron')
const path = require('node:path')
const sqlite3 = require('sqlite3').verbose()

// Disable GPU cache to avoid permission errors
app.commandLine.appendSwitch('disable-gpu-shader-disk-cache')
app.commandLine.appendSwitch('disable-http-cache')

// Database setup
const dbPath = path.join(__dirname, 'mercearia.db')
const db = new sqlite3.Database(dbPath)

// Create tables and migrations
db.serialize(() => {
    // Create customers table
    db.run(`CREATE TABLE IF NOT EXISTS customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        phone TEXT,
        address TEXT,
        city TEXT,
        number TEXT,
        notes TEXT
    )`)

    db.run(`CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        price REAL NOT NULL,
        stock INTEGER NOT NULL DEFAULT 0,
        expiry_date TEXT,
        barcode TEXT
    )`)

    db.run(`CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_id INTEGER,
        date TEXT DEFAULT CURRENT_TIMESTAMP,
        total REAL NOT NULL,
        payment_method TEXT DEFAULT 'dinheiro',
        FOREIGN KEY (customer_id) REFERENCES customers (id)
    )`)

    db.run(`CREATE TABLE IF NOT EXISTS sale_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        sale_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        price REAL NOT NULL,
        FOREIGN KEY (sale_id) REFERENCES sales (id),
        FOREIGN KEY (product_id) REFERENCES products (id)
    )`)

    // Migration: Add missing columns to products table
    db.all("PRAGMA table_info(products)", [], (err, columns) => {
        if (err) {
            console.error('Error checking products table:', err)
            return
        }

        const columnNames = columns.map(col => col.name)

        // Add expiry_date if missing
        if (!columnNames.includes('expiry_date')) {
            db.run('ALTER TABLE products ADD COLUMN expiry_date TEXT', (err) => {
                if (err && !err.message.includes('duplicate column')) {
                    console.error('Error adding expiry_date column:', err)
                } else if (!err) {
                    console.log('Successfully added expiry_date column to products table')
                }
            })
        }

        // Add barcode if missing
        if (!columnNames.includes('barcode')) {
            db.run('ALTER TABLE products ADD COLUMN barcode TEXT', (err) => {
                if (err && !err.message.includes('duplicate column')) {
                    console.error('Error adding barcode column:', err)
                } else if (!err) {
                    console.log('Successfully added barcode column to products table')

                    // Create unique index for barcode AFTER column is added
                    db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_barcode ON products(barcode) WHERE barcode IS NOT NULL', (err) => {
                        if (err && !err.message.includes('already exists')) {
                            console.error('Error creating barcode index:', err)
                        } else if (!err) {
                            console.log('Successfully created barcode unique index')
                        }
                    })
                }
            })
        } else {
            // Column exists, just ensure index exists
            db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_barcode ON products(barcode) WHERE barcode IS NOT NULL', (err) => {
                if (err && !err.message.includes('already exists')) {
                    console.error('Error creating barcode index:', err)
                } else if (!err) {
                    console.log('Successfully created barcode unique index')
                }
            })
        }

        // Add description if missing
        if (!columnNames.includes('description')) {
            db.run('ALTER TABLE products ADD COLUMN description TEXT', (err) => {
                if (err && !err.message.includes('duplicate column')) {
                    console.error('Error adding description column:', err)
                } else if (!err) {
                    console.log('Successfully added description column to products table')
                }
            })
        }

        // Add unit if missing
        if (!columnNames.includes('unit')) {
            db.run('ALTER TABLE products ADD COLUMN unit TEXT DEFAULT "un"', (err) => {
                if (err && !err.message.includes('duplicate column')) {
                    console.error('Error adding unit column:', err)
                } else if (!err) {
                    console.log('Successfully added unit column to products table')
                }
            })
        }
    })

    // Migration: Add payment_method to sales table
    db.all("PRAGMA table_info(sales)", [], (err, columns) => {
        if (err) {
            console.error('Error checking sales table:', err)
            return
        }

        const columnNames = columns.map(col => col.name)

        if (!columnNames.includes('payment_method')) {
            db.run('ALTER TABLE sales ADD COLUMN payment_method TEXT DEFAULT "dinheiro"', (err) => {
                if (err && !err.message.includes('duplicate column')) {
                    console.error('Error adding payment_method column:', err)
                } else if (!err) {
                    console.log('Successfully added payment_method column to sales table')
                }
            })
        }
    })

    // Migration: Update customers table structure
    db.all("PRAGMA table_info(customers)", [], (err, columns) => {
        if (err) {
            console.error('Error checking customers table:', err)
            return
        }

        const columnNames = columns.map(col => col.name)
        const hasAddress = columnNames.includes('address')
        const hasCity = columnNames.includes('city')
        const hasNumber = columnNames.includes('number')
        const hasNotes = columnNames.includes('notes')
        const hasEmail = columnNames.includes('email')

        // Remove email column and add new columns
        if (hasEmail || !hasAddress || !hasCity || !hasNumber || !hasNotes) {
            console.log('Migrating customers table...')

            db.serialize(() => {
                // Create new table with updated structure
                db.run(`CREATE TABLE IF NOT EXISTS customers_new (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    phone TEXT,
                    address TEXT,
                    city TEXT,
                    number TEXT,
                    notes TEXT
                )`)

                // Copy data from old table (excluding email)
                db.run(`INSERT INTO customers_new (id, name, phone)
                        SELECT id, name, phone FROM customers`)

                // Drop old table
                db.run('DROP TABLE customers')

                // Rename new table
                db.run('ALTER TABLE customers_new RENAME TO customers', (err) => {
                    if (err) {
                        console.error('Error migrating customers table:', err)
                    } else {
                        console.log('Successfully migrated customers table')
                    }
                })
            })
        }
    })
})

// IPC handlers
ipcMain.handle('get-customers', async () => {
    return await customerOperations.getAll()
})

ipcMain.handle('create-customer', async (event, customer) => {
    return await customerOperations.create(customer)
})

ipcMain.handle('update-customer', async (event, id, customer) => {
    return await customerOperations.update(id, customer)
})

ipcMain.handle('delete-customer', async (event, id) => {
    return await customerOperations.delete(id)
})

ipcMain.handle('get-products', async () => {
    return await productOperations.getAll()
})

ipcMain.handle('create-product', async (event, product) => {
    return await productOperations.create(product)
})

ipcMain.handle('update-product', async (event, id, product) => {
    return await productOperations.update(id, product)
})

ipcMain.handle('delete-product', async (event, id) => {
    return await productOperations.delete(id)
})

ipcMain.handle('create-sale', async (event, sale) => {
    return await saleOperations.create(sale)
})

ipcMain.handle('get-sales', async () => {
    return await saleOperations.getAll()
})

ipcMain.handle('get-sale-items', async (event, saleId) => {
    return await saleOperations.getItems(saleId)
})

ipcMain.handle('get-expiring-products', async (event, days) => {
    return await reportOperations.getExpiringProducts(days)
})

ipcMain.handle('get-top-selling-products', async (event, startDate, endDate) => {
    return await reportOperations.getTopSellingProducts(startDate, endDate)
})

// Window management handlers
ipcMain.handle('open-customers-window', () => {
    createCustomersWindow()
})

ipcMain.handle('open-products-window', () => {
    createProductsWindow()
})

ipcMain.handle('open-sales-window', () => {
    createSalesWindow()
})

ipcMain.handle('open-reports-window', () => {
    createReportsWindow()
})

ipcMain.handle('open-about-window', () => {
    createAboutWindow()
})

ipcMain.handle('open-external', async (event, url) => {
    const { shell } = require('electron')
    await shell.openExternal(url)
})

// CRUD operations for customers
const customerOperations = {
    getAll: () => {
        return new Promise((resolve, reject) => {
            db.all('SELECT * FROM customers', [], (err, rows) => {
                if (err) reject(err)
                else resolve(rows)
            })
        })
    },
    create: (customer) => {
        return new Promise((resolve, reject) => {
            const { name, phone, address, city, number, notes } = customer
            db.run('INSERT INTO customers (name, phone, address, city, number, notes) VALUES (?, ?, ?, ?, ?, ?)',
                [name, phone, address, city, number, notes], function (err) {
                    if (err) reject(err)
                    else resolve({ id: this.lastID, ...customer })
                })
        })
    },
    update: (id, customer) => {
        return new Promise((resolve, reject) => {
            const { name, phone, address, city, number, notes } = customer
            db.run('UPDATE customers SET name = ?, phone = ?, address = ?, city = ?, number = ?, notes = ? WHERE id = ?',
                [name, phone, address, city, number, notes, id], function (err) {
                    if (err) reject(err)
                    else resolve({ id, ...customer })
                })
        })
    },
    delete: (id) => {
        return new Promise((resolve, reject) => {
            db.run('DELETE FROM customers WHERE id = ?', [id], function (err) {
                if (err) reject(err)
                else resolve({ deleted: this.changes })
            })
        })
    }
}

// CRUD operations for products
const productOperations = {
    getAll: () => {
        return new Promise((resolve, reject) => {
            db.all('SELECT * FROM products', [], (err, rows) => {
                if (err) reject(err)
                else resolve(rows)
            })
        })
    },
    create: (product) => {
        return new Promise((resolve, reject) => {
            const { name, price, stock, expiry_date, barcode, description, unit } = product
            db.run('INSERT INTO products (name, price, stock, expiry_date, barcode, description, unit) VALUES (?, ?, ?, ?, ?, ?, ?)', [name, price, stock, expiry_date, barcode, description, unit], function (err) {
                if (err) reject(err)
                else resolve({ id: this.lastID, ...product })
            })
        })
    },
    update: (id, product) => {
        return new Promise((resolve, reject) => {
            const { name, price, stock, expiry_date, barcode, description, unit } = product
            db.run('UPDATE products SET name = ?, price = ?, stock = ?, expiry_date = ?, barcode = ?, description = ?, unit = ? WHERE id = ?', [name, price, stock, expiry_date, barcode, description, unit, id], function (err) {
                if (err) reject(err)
                else resolve({ id, ...product })
            })
        })
    },
    delete: (id) => {
        return new Promise((resolve, reject) => {
            db.run('DELETE FROM products WHERE id = ?', [id], function (err) {
                if (err) reject(err)
                else resolve({ deleted: this.changes })
            })
        })
    }
}

// CRUD operations for sales
const saleOperations = {
    create: (sale) => {
        return new Promise((resolve, reject) => {
            const { customer_id, items, payment_method = 'dinheiro' } = sale
            const total = items.reduce((sum, item) => sum + (item.price * item.quantity), 0)

            db.run('INSERT INTO sales (customer_id, total, payment_method) VALUES (?, ?, ?)',
                [customer_id, total, payment_method], function (err) {
                    if (err) reject(err)
                    else {
                        const saleId = this.lastID
                        const itemPromises = items.map(item => {
                            return new Promise((res, rej) => {
                                db.run('INSERT INTO sale_items (sale_id, product_id, quantity, price) VALUES (?, ?, ?, ?)',
                                    [saleId, item.product_id, item.quantity, item.price], function (err2) {
                                        if (err2) rej(err2)
                                        else res({ id: this.lastID, ...item })
                                    })
                            })
                        })
                        Promise.all(itemPromises).then(() => {
                            resolve({ id: saleId, customer_id, total, payment_method, items })
                        }).catch(reject)
                    }
                })
        })
    },
    getAll: () => {
        return new Promise((resolve, reject) => {
            db.all(`
                SELECT s.*, c.name as customer_name, 
                       GROUP_CONCAT(si.product_id || ':' || si.quantity || ':' || si.price) as items
                FROM sales s
                LEFT JOIN customers c ON s.customer_id = c.id
                LEFT JOIN sale_items si ON s.id = si.sale_id
                GROUP BY s.id
            `, [], (err, rows) => {
                if (err) reject(err)
                else {
                    const sales = rows.map(row => ({
                        ...row,
                        items: row.items ? row.items.split(',').map(item => {
                            const [product_id, quantity, price] = item.split(':')
                            return { product_id: parseInt(product_id), quantity: parseInt(quantity), price: parseFloat(price) }
                        }) : []
                    }))
                    resolve(sales)
                }
            })
        })
    },
    getItems: (saleId) => {
        return new Promise((resolve, reject) => {
            db.all(`
                SELECT si.*, p.name as product_name
                FROM sale_items si
                LEFT JOIN products p ON si.product_id = p.id
                WHERE si.sale_id = ?
            `, [saleId], (err, rows) => {
                if (err) reject(err)
                else resolve(rows)
            })
        })
    }
}

// Report operations
const reportOperations = {
    getExpiringProducts: (days = 30) => {
        return new Promise((resolve, reject) => {
            const targetDate = new Date()
            targetDate.setDate(targetDate.getDate() + days)
            const targetDateStr = targetDate.toISOString().split('T')[0]
            const todayStr = new Date().toISOString().split('T')[0]

            db.all(`
                SELECT * FROM products 
                WHERE expiry_date IS NOT NULL 
                AND expiry_date <= ? 
                AND expiry_date >= ?
                ORDER BY expiry_date ASC
            `, [targetDateStr, todayStr], (err, rows) => {
                if (err) reject(err)
                else {
                    const productsWithDays = rows.map(product => {
                        const expiryDate = new Date(product.expiry_date)
                        const today = new Date()
                        const daysRemaining = Math.ceil((expiryDate - today) / (1000 * 60 * 60 * 24))
                        return { ...product, daysRemaining }
                    })
                    resolve(productsWithDays)
                }
            })
        })
    },
    getTopSellingProducts: (startDate, endDate) => {
        return new Promise((resolve, reject) => {
            db.all(`
                SELECT 
                    p.id,
                    p.name,
                    p.price,
                    SUM(si.quantity) as total_quantity,
                    SUM(si.quantity * si.price) as total_revenue,
                    COUNT(DISTINCT si.sale_id) as sale_count
                FROM sale_items si
                JOIN products p ON si.product_id = p.id
                JOIN sales s ON si.sale_id = s.id
                WHERE DATE(s.date) BETWEEN DATE(?) AND DATE(?)
                GROUP BY p.id, p.name, p.price
                ORDER BY total_quantity DESC
            `, [startDate, endDate], (err, rows) => {
                if (err) reject(err)
                else resolve(rows)
            })
        })
    }
}

const createWindow = () => {
    const win = new BrowserWindow({
        width: 1400,
        height: 900,
        webPreferences: {
            preload: path.join(__dirname, 'preloader.js')
        },
        show: false
    })

    // Maximizar a janela
    win.maximize()

    win.loadFile('index.html')

    win.once('ready-to-show', () => {
        win.show()
    })

    return win
}

// Function to create customers window
const createCustomersWindow = () => {
    const customersWin = new BrowserWindow({
        width: 1400,
        height: 900,
        title: 'Cadastro de Clientes - Mercearia Digital',
        webPreferences: {
            preload: path.join(__dirname, 'preloader.js')
        },
        show: false
    })

    customersWin.maximize()
    customersWin.loadFile('customers.html')

    customersWin.once('ready-to-show', () => {
        customersWin.show()
    })

    return customersWin
}

// Function to create products window
const createProductsWindow = () => {
    const productsWin = new BrowserWindow({
        width: 1400,
        height: 900,
        title: 'Cadastro de Produtos - Mercearia Digital',
        webPreferences: {
            preload: path.join(__dirname, 'preloader.js')
        },
        show: false
    })

    productsWin.maximize()
    productsWin.loadFile('products.html')

    productsWin.once('ready-to-show', () => {
        productsWin.show()
    })

    return productsWin
}

// Function to create sales window
const createSalesWindow = () => {
    const salesWin = new BrowserWindow({
        width: 1400,
        height: 900,
        title: 'Sistema de Vendas - Mercearia Digital',
        webPreferences: {
            preload: path.join(__dirname, 'preloader.js')
        },
        show: false
    })

    salesWin.maximize()
    salesWin.loadFile('sales.html')

    salesWin.once('ready-to-show', () => {
        salesWin.show()
    })

    return salesWin
}

// Function to create reports window
const createReportsWindow = () => {
    const reportsWin = new BrowserWindow({
        width: 1400,
        height: 900,
        title: 'Relatórios - Mercearia Digital',
        webPreferences: {
            preload: path.join(__dirname, 'preloader.js')
        },
        show: false
    })

    reportsWin.maximize()
    reportsWin.loadFile('reports.html')

    reportsWin.once('ready-to-show', () => {
        reportsWin.show()
    })

    return reportsWin
}

const createAboutWindow = () => {
    const aboutWin = new BrowserWindow({
        width: 1400,
        height: 900,
        title: 'Sobre - Lojas de Conveniência',
        webPreferences: {
            preload: path.join(__dirname, 'preloader.js'),
            nodeIntegration: true,
            contextIsolation: false
        },
        show: false
    })

    aboutWin.maximize()
    aboutWin.loadFile('about.html')

    aboutWin.once('ready-to-show', () => {
        aboutWin.show()
    })

    return aboutWin
}

app.whenReady().then(() => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow()
    }
    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow()
        }
    })
})

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit()
    }
})   
