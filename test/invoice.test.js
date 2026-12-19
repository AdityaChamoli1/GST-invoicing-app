'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');

const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// These in-memory order lines include the fields used by the invoice and
// pricing modules. A null gstRate represents the legacy order line shape,
// which does not snapshot a rate; pricing resolves its rate from HSN.
const cases = {
  '1001': {
    coupon: '',
    items: [
      { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 500, qty: 1, gstRate: null },
      { id: 2, sku: 'GHEE', name: 'Ghee', hsn: '0405', price: 500, qty: 1, gstRate: null }
    ],
    invoice: {
      subtotal: 1000, discount: 0, tax: 85, cgst: 42.5, sgst: 42.5, total: 1085,
      gstPercent: [5, 12], lineTax: [25, 60]
    },
    checkout: {
      subtotal: 1000, discount: 0, tax: 85, cgst: 42.5, sgst: 42.5, total: 1085,
      gstPercent: [5, 12], lineTax: [25, 60]
    }
  },
  '1002': {
    coupon: 'SAVE10',
    items: [
      { id: 1, sku: 'RICE', name: 'Rice', hsn: '1006', price: 500, qty: 1, gstRate: null },
      { id: 2, sku: 'GHEE', name: 'Ghee', hsn: '0405', price: 200, qty: 1, gstRate: null }
    ],
    invoice: {
      subtotal: 700, discount: 70, tax: 44.1, cgst: 22.05, sgst: 22.05, total: 674.1,
      gstPercent: [5, 12], lineTax: [22.5, 21.6]
    },
    checkout: {
      subtotal: 700, discount: 70, tax: 44.1, cgst: 22.05, sgst: 22.05, total: 674.1,
      gstPercent: [5, 12], lineTax: [22.5, 21.6]
    }
  },
  '1004': {
    coupon: 'SAVE10',
    items: [
      { id: 3, sku: 'TEA', name: 'Tea', hsn: '0902', price: 2240, qty: 1, gstRate: null }
    ],
    invoice: {
      subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2,
      gstPercent: [18], lineTax: [376.2]
    },
    checkout: {
      subtotal: 2240, discount: 150, tax: 376.2, cgst: 188.1, sgst: 188.1, total: 2466.2,
      gstPercent: [18], lineTax: [376.2]
    }
  },
  '1008': {
    coupon: '',
    items: [
      { id: 4, sku: 'TEA', name: 'Tea', hsn: '0902', price: 300, qty: 2, gstRate: null },
      { id: 5, sku: 'COFFEE', name: 'Coffee', hsn: '0901', price: 200, qty: 1, gstRate: null }
    ],
    invoice: {
      subtotal: 800, discount: 0, tax: 144, cgst: 72, sgst: 72, total: 944,
      gstPercent: [18, 18], lineTax: [108, 36]
    },
    checkout: {
      subtotal: 800, discount: 0, tax: 144, cgst: 72, sgst: 72, total: 944,
      gstPercent: [18, 18], lineTax: [108, 36]
    }
  }
};

function invoiceSummary(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    gstPercent: figures.rows.map((row) => row.gstPercent),
    lineTax: figures.rows.map((row) => row.lineTax)
  };
}

function checkoutSummary(figures) {
  return {
    subtotal: figures.subtotal,
    discount: figures.discount,
    tax: figures.tax,
    cgst: figures.cgst,
    sgst: figures.sgst,
    total: figures.total,
    gstPercent: figures.lines.map((line) => line.gstPercent),
    lineTax: figures.lines.map((line) => line.tax)
  };
}

function runBoth(id) {
  const fixture = cases[id];
  const order = { id: Number(id), items: fixture.items, coupon: fixture.coupon };
  return {
    invoice: invoice.computeInvoiceFigures(order),
    checkout: pricing.computeTotals(fixture.items, fixture.coupon)
  };
}

for (const id of ['1001', '1002', '1004', '1008']) {
  const testName = id === '1008'
    ? 'CURRENT BEHAVIOUR: order #1008 invoice figures'
    : 'REGRESSION: order #' + id + ' invoice figures match checkout';
  test(testName, () => {
    const result = runBoth(id);
    assert.deepEqual(invoiceSummary(result.invoice), cases[id].invoice);
    assert.deepEqual(checkoutSummary(result.checkout), cases[id].checkout);
  });
}
test('CORRECT BEHAVIOUR: invoice figures match checkout for all ticket orders', async (t) => {
  for (const id of ['1001', '1002', '1004', '1008']) {
    await t.test('order #' + id, () => {
      const result = runBoth(id);
      assert.deepEqual(invoiceSummary(result.invoice), checkoutSummary(result.checkout));
    });
  }
});
