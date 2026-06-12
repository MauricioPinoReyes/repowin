import { Storage } from './storage.js';
import { getCurrentMonthKey } from './utils/helpers.js';

let state = Storage.load();
const listeners = [];

export const Store = {
    getState() {
        return state;
    },
    
    subscribe(listener) {
        listeners.push(listener);
    },
    
    emit() {
        Storage.save(state);
        listeners.forEach(listener => listener(state));
    },

    initMonth(initialBalance, remAction, prevRemanente) {
        const currentKey = getCurrentMonthKey();
        let finalBalance = initialBalance;
        let ahorroAdicional = 0;

        if (prevRemanente !== 0) {
            if (remAction === 'traspasar') {
                finalBalance += prevRemanente;
            } else if (remAction === 'ahorro' && prevRemanente > 0) {
                ahorroAdicional = prevRemanente;
            }
        }

        state.currentMonth = currentKey;
        state.saldoInicial = finalBalance;
        state.ahorroAcumulado += ahorroAdicional;
        state.transactions = []; // Limpieza para nuevo ciclo mensual
        this.emit();
    },

    addTransaction(tx) {
        state.transactions.push({
            id: crypto.randomUUID(),
            date: new Date().toISOString(),
            ...tx
        });
        this.emit();
    },

    deleteTransaction(id) {
        state.transactions = state.transactions.filter(tx => tx.id !== id);
        this.emit();
    },

    checkMonthTransition() {
        const currentKey = getCurrentMonthKey();
        return state.currentMonth !== currentKey;
    }
};