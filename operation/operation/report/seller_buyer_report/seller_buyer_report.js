// Copyright (c) 2025, Tafadzwa Barwa and contributors
// For license information, please see license.txt

frappe.query_reports["Seller-Buyer Report"] = {
	// Copyright (c) 2025, Your Company and contributors
// For license information, please see license.txt

 
    "filters": [
        {
            "fieldname": "from_date",
            "label": __("From Date"),
            "fieldtype": "Date",
            "default": frappe.datetime.add_months(frappe.datetime.get_today(), -1),
            "reqd": 1
        },
        {
            "fieldname": "to_date",
            "label": __("To Date"),
            "fieldtype": "Date",
            "default": frappe.datetime.get_today(),
            "reqd": 1
        },
        {
            "fieldname": "transaction_id",
            "label": __("Transaction ID"),
            "fieldtype": "Link",
            "options": "Transaction BDC"
        },
        {
            "fieldname": "branch",
            "label": __("Branch"),
            "fieldtype": "Link",
            "options": "Branch"
        },
        {
            "fieldname": "selling_currency",
            "label": __("Selling Currency"),
            "fieldtype": "Select",
            "options": "\nUSD\nZWIG\nZAR"
        },
        {
            "fieldname": "converted_to",
            "label": __("Converted To"),
            "fieldtype": "Select",
            "options": "\nUSD\nZWIG\nZAR"
        }
    ],
    
    "formatter": function(value, row, column, data, default_formatter) {
        value = default_formatter(value, row, column, data);
        
        // Format total row
        if (data && data.is_total) {
            return '<div style="font-weight: bold; background-color: #dbeafe; padding: 5px;">' + value + '</div>';
        }
        
        // Format child rows (additional buyers)
        if (data && data.is_child_row) {
            if (column.fieldname === "buyer_name" || column.fieldname === "amount_offered" || column.fieldname === "received") {
                return '<div style="padding-left: 20px; color: #6b7280;">' + value + '</div>';
            }
            return '<div style="color: #9ca3af;">' + value + '</div>';
        }
        
        // Highlight exchange rates
        if (column.fieldname === "agreed_exchange_rate" || column.fieldname === "buying_rate") {
            if (value) {
                return '<div style="font-weight: 500; color: #2563eb;">' + value + '</div>';
            }
        }
        
        // Highlight margin
        if (column.fieldname === "margin" && value) {
            let color = parseFloat(value) > 0 ? "#10b981" : "#ef4444";
            return '<div style="font-weight: 500; color: ' + color + ';">' + value + '</div>';
        }
        
        return value;
    },
    
    "onload": function(report) {
        // Add export button
        // report.page.add_inner_button(__("Export to Excel"), function() {
        //     frappe.utils.download_as_excel(
        //         report.get_data(),
        //         report.columns,
        //         "Forex_Trade_Report"
        //     );
        // });
        
        // Add summary button
        // report.page.add_inner_button(__("Show Summary"), function() {
        //     show_summary_dialog(report);
        // });
        
        // // Add print button
        // report.page.add_inner_button(__("Print Report"), function() {
        //     print_report(report);
        // });
    }
};

function show_summary_dialog(report) {
    let data = report.get_data();
    
    // Calculate statistics
    let total_transactions = 0;
    let total_sold = 0;
    let total_received = 0;
    let total_margin = 0;
    let total_buyers = 0;
    let currency_breakdown = {};
    
    data.forEach(row => {
        if (!row.is_total && !row.is_child_row && row.transaction_id) {
            total_transactions++;
            total_sold += parseFloat(row.amount_sold || 0);
            total_received += parseFloat(row.receiving_amount || 0);
            total_margin += parseFloat(row.margin || 0);
            
            // Track currency breakdown
            let currency = row.selling_currency;
            if (currency) {
                if (!currency_breakdown[currency]) {
                    currency_breakdown[currency] = 0;
                }
                currency_breakdown[currency] += parseFloat(row.amount_sold || 0);
            }
        }
        
        if (row.buyer_name) {
            total_buyers++;
        }
    });
    
    let currency_html = '';
    for (let currency in currency_breakdown) {
        currency_html += `
            <tr>
                <td><strong>${currency}:</strong></td>
                <td style="text-align: right;">${format_currency(currency_breakdown[currency])}</td>
            </tr>
        `;
    }
    
    let summary_dialog = new frappe.ui.Dialog({
        title: 'Forex Trade Summary',
        size: 'large',
        fields: [
            {
                fieldname: 'summary_html',
                fieldtype: 'HTML',
                options: `
                    <div style="padding: 20px;">
                        <h4>Summary Statistics</h4>
                        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-top: 20px;">
                            <div style="border: 2px solid #3b82f6; border-radius: 8px; padding: 15px; background: #dbeafe;">
                                <h5 style="color: #3b82f6; margin-top: 0;">📊 Transaction Overview</h5>
                                <table style="width: 100%;">
                                    <tr>
                                        <td><strong>Total Transactions:</strong></td>
                                        <td style="text-align: right;">${total_transactions}</td>
                                    </tr>
                                    <tr>
                                        <td><strong>Total Buyers:</strong></td>
                                        <td style="text-align: right;">${total_buyers}</td>
                                    </tr>
                                    <tr>
                                        <td><strong>Total Margin:</strong></td>
                                        <td style="text-align: right;">${format_currency(total_margin)}</td>
                                    </tr>
                                </table>
                            </div>
                            <div style="border: 2px solid #10b981; border-radius: 8px; padding: 15px; background: #d1fae5;">
                                <h5 style="color: #10b981; margin-top: 0;">💰 Currency Breakdown</h5>
                                <table style="width: 100%;">
                                    ${currency_html}
                                </table>
                            </div>
                        </div>
                        <div style="margin-top: 30px; padding: 15px; background: #f3f4f6; border-radius: 8px;">
                            <h5>Financial Summary</h5>
                            <table style="width: 100%;">
                                <tr>
                                    <td><strong>Total Amount Sold:</strong></td>
                                    <td style="text-align: right;">${format_currency(total_sold)}</td>
                                </tr>
                                <tr>
                                    <td><strong>Total Received:</strong></td>
                                    <td style="text-align: right;">${format_currency(total_received)}</td>
                                </tr>
                                <tr style="border-top: 2px solid #ddd;">
                                    <td><strong>Average Margin per Transaction:</strong></td>
                                    <td style="text-align: right;">${format_currency(total_margin / total_transactions)}</td>
                                </tr>
                            </table>
                        </div>
                    </div>
                `
            }
        ]
    });
    
    summary_dialog.show();
}

function print_report(report) {
    let data = report.get_data();
    let filters = report.get_filter_values();
    
    let print_html = `
        <div style="text-align: center; margin-bottom: 30px;">
            <h2>Berude Change Forex Trade Report</h2>
            <p>Period: ${filters.from_date} to ${filters.to_date}</p>
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 12px;">
            <thead>
                <tr style="background-color: #f5f5f5;">
                    <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Trans ID</th>
                    <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Date</th>
                    <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Seller</th>
                    <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Amount Sold</th>
                    <th style="border: 1px solid #ddd; padding: 8px;">Currency</th>
                    <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Rate</th>
                    <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Receiving</th>
                    <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Margin</th>
                    <th style="border: 1px solid #ddd; padding: 8px; text-align: left;">Buyer</th>
                    <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Offered</th>
                    <th style="border: 1px solid #ddd; padding: 8px; text-align: right;">Received</th>
                </tr>
            </thead>
            <tbody>
    `;
    
    data.forEach(row => {
        let row_style = "";
        if (row.is_total) {
            row_style = "background-color: #dbeafe; font-weight: bold;";
        } else if (row.is_child_row) {
            row_style = "color: #6b7280;";
        }
        
        print_html += `
            <tr style="${row_style}">
                <td style="border: 1px solid #ddd; padding: 6px;">${row.transaction_id || ''}</td>
                <td style="border: 1px solid #ddd; padding: 6px;">${row.posting_date || ''}</td>
                <td style="border: 1px solid #ddd; padding: 6px;">${row.seller || ''}</td>
                <td style="border: 1px solid #ddd; padding: 6px; text-align: right;">${row.amount_sold || ''}</td>
                <td style="border: 1px solid #ddd; padding: 6px;">${row.selling_currency || ''}</td>
                <td style="border: 1px solid #ddd; padding: 6px; text-align: right;">${row.agreed_exchange_rate || ''}</td>
                <td style="border: 1px solid #ddd; padding: 6px; text-align: right;">${row.receiving_amount || ''}</td>
                <td style="border: 1px solid #ddd; padding: 6px; text-align: right;">${row.margin || ''}</td>
                <td style="border: 1px solid #ddd; padding: 6px;">${row.buyer_name || ''}</td>
                <td style="border: 1px solid #ddd; padding: 6px; text-align: right;">${row.amount_offered || ''}</td>
                <td style="border: 1px solid #ddd; padding: 6px; text-align: right;">${row.received || ''}</td>
            </tr>
        `;
    });
    
    print_html += `
            </tbody>
        </table>
    `;
    
    let print_window = window.open('', '_blank');
    print_window.document.write(`
        <html>
            <head>
                <title>Forex Trade Report</title>
                <style>
                    body { font-family: Arial, sans-serif; margin: 20px; }
                    @media print { body { margin: 0; } }
                </style>
            </head>
            <body>
                ${print_html}
            </body>
        </html>
    `);
    print_window.document.close();
    print_window.print();
}