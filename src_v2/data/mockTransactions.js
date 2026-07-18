// History feed displayed on Transactions screen. Times are relative offsets.
export const MOCK_TRANSACTIONS = [
  { id: 't10', type: 'add',    productName: 'Tomato Paste', productNameTr: 'Salça',         qty: 2, at: minutesAgo(5)   },
  { id: 't9',  type: 'remove', productName: 'Chicken Breast', productNameTr: 'Tavuk Göğsü', qty: 1, at: minutesAgo(45)  },
  { id: 't8',  type: 'edit',   productName: 'Eggs',           productNameTr: 'Yumurta',     qty: 0, at: hoursAgo(2)     },
  { id: 't7',  type: 'remove', productName: 'Spinach',        productNameTr: 'Ispanak',     qty: 1, at: hoursAgo(4)     },
  { id: 't6',  type: 'add',    productName: 'Olive Oil',      productNameTr: 'Zeytinyağı',  qty: 1, at: hoursAgo(8)     },
  { id: 't5',  type: 'remove', productName: 'Whole Milk',     productNameTr: 'Süt',         qty: 1, at: daysAgo(1)      },
  { id: 't4',  type: 'delete', productName: 'Old Pasta',      productNameTr: 'Eski Makarna',qty: 0, at: daysAgo(1)      },
  { id: 't3',  type: 'add',    productName: 'Greek Yogurt',   productNameTr: 'Yoğurt',      qty: 4, at: daysAgo(2)      },
  { id: 't2',  type: 'add',    productName: 'Brown Rice',     productNameTr: 'Esmer Pirinç',qty: 3, at: daysAgo(3)      },
  { id: 't1',  type: 'edit',   productName: 'Olive Oil',      productNameTr: 'Zeytinyağı',  qty: 0, at: daysAgo(5)      },
];

function minutesAgo(m) { const d = new Date(); d.setMinutes(d.getMinutes() - m); return d.toISOString(); }
function hoursAgo(h)   { const d = new Date(); d.setHours(d.getHours()   - h); return d.toISOString(); }
function daysAgo(d)    { const x = new Date(); x.setDate(x.getDate()     - d); return x.toISOString(); }
