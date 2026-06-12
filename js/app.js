import { Store } from './store.js';
import { formatCurrency, getDaysInCurrentMonth, getCurrentMonthKey } from './utils/helpers.js';

// Elementos del DOM del Core
const modal = document.getElementById('modal-initial');
const modalDesc = document.getElementById('modal-desc');
const remanenteOptions = document.getElementById('remanente-options');
const remValSpan = document.getElementById('rem-val');
const optAhorro = document.getElementById('opt-ahorro');
const initialForm = document.getElementById('initial-form');
const txForm = document.getElementById('tx-form');
const txList = document.getElementById('tx-list');
const filterCategory = document.getElementById('filter-category');

// Suscripción al Store: Render Reactor
Store.subscribe((state) => {
    renderDashboard(state);
});

// Inicialización de la Aplicación
document.addEventListener('DOMContentLoaded', () => {
    document.getElementById('current-date-view').innerText = `Ciclo Contable: ${getCurrentMonthKey()}`;
    
    if (Store.checkMonthTransition()) {
        setupMonthModal();
    } else {
        renderDashboard(Store.getState());
    }
});

function setupMonthModal() {
    const oldState = Store.getState();
    const transicionando = oldState.currentMonth !== null;
    
    if (transicionando) {
        modalDesc.innerText = `Detectamos un cambio de ciclo fiscal o datos iniciales faltantes.`;
        // Calcular remanente del mes saliente
        const ingresos = oldState.transactions.filter(t => t.type === 'ingreso').reduce((acc, t) => acc + t.amount, 0);
        const gastos = oldState.transactions.filter(t => t.type === 'gasto').reduce((acc, t) => acc + t.amount, 0);
        const remanente = oldState.saldoInicial + ingresos - gastos;

        remanenteOptions.classList.remove('hidden');
        remValSpan.innerText = formatCurrency(remanente);
        window.prevRemanente = remanente; // Guardar temporalmente en contexto de carga

        if (remanente <= 0) {
            optAhorro.style.display = 'none';
        }
    } else {
        modalDesc.innerText = `Bienvenido. Defina su fondo inicial para arrancar el control de flujos de efectivo.`;
        window.prevRemanente = 0;
    }
    
    modal.classList.remove('hidden');
}

// Envío de inicialización de mes
initialForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const amount = parseFloat(document.getElementById('init-amount').value);
    const action = document.querySelector('input[name="rem-action"]:checked')?.value || 'ignorar';
    
    Store.initMonth(amount, action, window.prevRemanente || 0);
    modal.classList.add('hidden');
});

// Envío de nuevas transacciones
txForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const type = document.getElementById('tx-type').value;
    const amount = parseFloat(document.getElementById('tx-amount').value);
    const category = document.getElementById('tx-category').value;
    const description = document.getElementById('tx-desc').value;

    Store.addTransaction({ type, amount, category, description });
    txForm.reset();
});

// Filtro en tiempo real
filterCategory.addEventListener('change', () => {
    renderDashboard(Store.getState());
});

// Lógica de Renderizado Reactivo y Cálculos Métricos
function renderDashboard(state) {
    const currentFilter = filterCategory.value;
    
    // 1. Cálculos Financieros Cores
    const totalIncome = state.transactions
        .filter(t => t.type === 'ingreso')
        .reduce((sum, t) => sum + t.amount, 0);
        
    const totalExpenses = state.transactions
        .filter(t => t.type === 'gasto')
        .reduce((sum, t) => sum + t.amount, 0);

    const available = state.saldoInicial + totalIncome - totalExpenses;

    // Actualizar Textos Métricos
    document.getElementById('m-initial').innerText = formatCurrency(state.saldoInicial);
    document.getElementById('m-income').innerText = `+${formatCurrency(totalIncome)}`;
    document.getElementById('m-expenses').innerText = `-${formatCurrency(totalExpenses)}`;
    
    const navAvailable = document.getElementById('m-available');
    navAvailable.innerText = formatCurrency(available);
    navAvailable.className = `metric-val ${available < 0 ? 'minus' : ''}`;

    // 2. RF-03: Algoritmo Burn Rate (Ritmo de Gasto)
    const today = new Date();
    const totalDays = getDaysInCurrentMonth();
    const daysLeft = totalDays - today.getDate() + 1;
    const burnRateBanner = document.getElementById('burn-rate-banner');
    
    if (available > 0 && daysLeft > 0) {
        const dailyAllowance = available / daysLeft;
        burnRateBanner.style.display = 'block';
        document.getElementById('burn-rate-text').innerText = 
            `Ritmo de Gasto Saludable: Tienes un presupuesto objetivo diario de ${formatCurrency(dailyAllowance)} durante los próximos ${daysLeft} días del ciclo.`;
    } else if (available <= 0) {
        burnRateBanner.style.display = 'block';
        burnRateBanner.style.borderLeftColor = 'var(--color-danger)';
        document.getElementById('burn-rate-text').innerText = `Alerta Crítica: El saldo disponible se ha agotado antes del cierre del mes.`;
    }

    // 3. Render de la Lista Filtrada
    txList.innerHTML = '';
    const filteredTx = state.transactions.filter(t => currentFilter === 'all' || t.category === currentFilter);
    
    filteredTx.reverse().forEach(tx => {
        const item = document.createElement('div');
        item.className = 'tx-item';
        item.innerHTML = `
            <div>
                <strong style="display:block;">${tx.description}</strong>
                <small style="color:var(--text-muted);">${tx.category} • ${new Date(tx.date).toLocaleDateString()}</small>
            </div>
            <div style="display:flex; align-items:center; gap:1rem;">
                <span class="${tx.type === 'gasto' ? 'minus' : 'plus'}" style="font-weight:600;">
                    ${tx.type === 'gasto' ? '-' : '+'}${formatCurrency(tx.amount)}
                </span>
                <button class="btn-del" data-id="${tx.id}">✕</button>
            </div>
        `;
        
        // Listener de eliminación integrado directamente por nodo encapsulado
        item.querySelector('.btn-del').addEventListener('click', (e) => {
            const id = e.target.getAttribute('data-id');
            Store.deleteTransaction(id);
        });
        
        txList.appendChild(item);
    });

    // 4. RNF-02: Render de Gráfico Dinámico mediante SVG Nativo
    renderSvgChart(state.transactions);
}

function renderSvgChart(transactions) {
    const container = document.getElementById('chart-container');
    container.innerHTML = '';

    const expensesByCategory = transactions
        .filter(t => t.type === 'gasto')
        .reduce((acc, t) => {
            acc[t.category] = (acc[t.category] || 0) + t.amount;
            return acc;
        }, {});

    const categories = Object.keys(expensesByCategory);
    if (categories.length === 0) {
        container.innerHTML = `<p style="color:var(--text-muted); font-size:0.875rem; padding: 2rem 0;">Sin gastos registrados para graficar.</p>`;
        return;
    }

    const maxVal = Math.max(...Object.values(expensesByCategory));
    const svgWidth = 300;
    const svgHeight = 150;
    const barWidth = 35;
    const gap = 15;
    
    let svgContent = `<svg width="100%" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}" style="overflow:visible;">`;
    
    categories.forEach((cat, index) => {
        const amount = expensesByCategory[cat];
        // Regla de tres simple para escalar la barra al alto del SVG
        const barHeight = (amount / maxVal) * (svgHeight - 40); 
        const x = index * (barWidth + gap) + 20;
        const y = svgHeight - barHeight - 20;

        svgContent += `
            <rect x="${x}" y="${y}" width="${barWidth}" height="${barHeight}" fill="var(--color-brand)" rx="4"/>
            <text x="${x + barWidth/2}" y="${svgHeight - 4}" font-size="9" fill="var(--text-muted)" text-anchor="middle">${cat.substring(0,5)}..</text>
            <text x="${x + barWidth/2}" y="${y - 6}" font-size="9" font-weight="bold" fill="var(--text-main)" text-anchor="middle">${Math.round(amount)}</text>
        `;
    });
    
    svgContent += `</svg>`;
    container.innerHTML = svgContent;
}