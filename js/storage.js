const DB_KEY = 'FINANZAS_VANILLA_DATA';

export const Storage = {
    save(data) {
        localStorage.setItem(DB_KEY, JSON.stringify(data));
    },
    load() {
        const data = localStorage.getItem(DB_KEY);
        return data ? JSON.parse(data) : {
            currentMonth: null,
            saldoInicial: 0,
            ahorroAcumulado: 0,
            transactions: []
        };
    }
};