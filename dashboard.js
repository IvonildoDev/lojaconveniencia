// Dashboard functions
async function openCustomersWindow() {
    try {
        await window.electronAPI.openCustomersWindow()
    } catch (error) {
        console.error('Error opening customers window:', error)
        alert('Erro ao abrir janela de clientes')
    }
}

async function openProductsWindow() {
    try {
        await window.electronAPI.openProductsWindow()
    } catch (error) {
        console.error('Error opening products window:', error)
        alert('Erro ao abrir janela de produtos')
    }
}

async function openSalesWindow() {
    try {
        await window.electronAPI.openSalesWindow()
    } catch (error) {
        console.error('Error opening sales window:', error)
        alert('Erro ao abrir janela de vendas')
    }
}

async function openReportsWindow() {
    try {
        await window.electronAPI.openReportsWindow()
    } catch (error) {
        console.error('Error opening reports window:', error)
        alert('Erro ao abrir janela de relatórios')
    }
}

async function openAboutWindow() {
    try {
        await window.electronAPI.openAboutWindow()
    } catch (error) {
        console.error('Error opening about window:', error)
        alert('Erro ao abrir janela sobre')
    }
}

// Initialize dashboard
document.addEventListener('DOMContentLoaded', () => {
    console.log('Dashboard loaded successfully')

    // Add event listeners to menu cards
    document.querySelectorAll('.menu-card[data-action]').forEach(card => {
        card.addEventListener('click', () => {
            const action = card.getAttribute('data-action')

            // Add click animation
            card.style.transform = 'scale(0.95)'
            setTimeout(() => {
                card.style.transform = ''
            }, 150)

            switch (action) {
                case 'customers':
                    openCustomersWindow()
                    break
                case 'products':
                    openProductsWindow()
                    break
                case 'sales':
                    openSalesWindow()
                    break
                case 'reports':
                    openReportsWindow()
                    break
                case 'about':
                    openAboutWindow()
                    break
            }
        })

        // Add keyboard accessibility
        card.setAttribute('tabindex', '0')
        card.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                card.click()
            }
        })
    })
})