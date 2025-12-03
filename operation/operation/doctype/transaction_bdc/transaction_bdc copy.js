
frappe.ui.form.on("Transaction BDC", {
    refresh(frm) {
        frm.set_query('seller', function() {
            return {
                filters: { is_seller: 1 },
                query: "operation.operation.doctype.transaction_bdc.transaction_bdc.get_seller_detail"
            };
        });

        // Update both main doctype and child table column headers based on converted_to value
        update_amount_column_header(frm);
        update_receiving_amount_label(frm);

		// Set initial calculation on form load
        calculate_receiving_amount(frm);
    },


	// convert to currency
	amount_sold(frm) {
        calculate_receiving_amount(frm);
    },

    agreed_exchange_rate(frm) {
        calculate_receiving_amount(frm);
    },

    selling_currency(frm) {
		// Update to_receive column header when selling_currency changes
        update_amount_column_header(frm);


        // When selling currency changes, clear dependent fields and recalculate
        if (frm.doc.selling_currency && frm.doc.converted_to) {
            if (frm.doc.selling_currency === frm.doc.converted_to) {
                // Same currency - set exchange rate to 1
                frm.set_value('agreed_exchange_rate', 1);
            } else {
                // Different currencies - clear exchange rate for manual input
                frm.set_value('agreed_exchange_rate', '');
            }
        }
        calculate_receiving_amount(frm);
    },

    converted_to(frm) {
		// Update column headers when converted_to field changes
        update_amount_column_header(frm);
        update_receiving_amount_label(frm);


        // When target currency changes, clear dependent fields and recalculate
        if (frm.doc.selling_currency && frm.doc.converted_to) {
            if (frm.doc.selling_currency === frm.doc.converted_to) {
                // Same currency - set exchange rate to 1
                frm.set_value('agreed_exchange_rate', 1);
            } else {
                // Different currencies - clear exchange rate for manual input
                frm.set_value('agreed_exchange_rate', '');
            }
        }
        calculate_receiving_amount(frm);
    }
});

function update_amount_column_header(frm) {
    if (frm.doc.converted_to || frm.doc.selling_currency) {
        // Get the child table field
        let child_table_field = frm.get_field('buyer_amount');

        if (child_table_field && child_table_field.grid) {
            // Find the amount and to_receive columns
            let amount_field = child_table_field.grid.docfields.find(df => df.fieldname === 'amount');
            let to_receive_field = child_table_field.grid.docfields.find(df => df.fieldname === 'to_receive');

            // Update amount column with converted_to currency
            if (amount_field && frm.doc.converted_to) {
                amount_field.label = `Amount (${frm.doc.converted_to})`;
            }

            // Update to_receive column with selling_currency
            if (to_receive_field && frm.doc.selling_currency) {
                to_receive_field.label = `To Receive (${frm.doc.selling_currency})`;
            }

            // Refresh the child table once to show updated headers
            child_table_field.grid.refresh();

            // Update the DOM directly for immediate visual feedback
            setTimeout(() => {
                if (amount_field && frm.doc.converted_to) {
                    let amount_header = child_table_field.grid.wrapper.find(`[data-fieldname="amount"] .col-header-content`);
                    if (amount_header.length) {
                        amount_header.text(`Amount (${frm.doc.converted_to})`);
                    }
                }

                if (to_receive_field && frm.doc.selling_currency) {
                    let to_receive_header = child_table_field.grid.wrapper.find(`[data-fieldname="to_receive"] .col-header-content`);
                    if (to_receive_header.length) {
                        to_receive_header.text(`To Receive (${frm.doc.selling_currency})`);
                    }
                }
            }, 100);
        }
    }
}

function update_receiving_amount_label(frm) {
    if (frm.doc.converted_to) {
        // Update the receiving_amount field label on the main doctype
        let receiving_amount_field = frm.get_field('receiving_amount');

        if (receiving_amount_field) {
            // Update the field label to include the currency
            receiving_amount_field.df.label = `Receiving Amount (${frm.doc.converted_to})`;

            // Refresh the field to show updated label
            receiving_amount_field.refresh();

            // Also update the label in the DOM directly for immediate visual update
            setTimeout(() => {
                try {
                    // Use jQuery to find the label element
                    let label_element = $(receiving_amount_field.wrapper).find('.control-label');
                    if (label_element.length) {
                        label_element.text(`Receiving Amount (${frm.doc.converted_to})`);
                    }
                } catch (e) {
                    // Fallback: just rely on the field refresh
                    console.log('Could not update DOM label directly, using field refresh only');
                }
            }, 100);
        }
    }
}

function calculate_receiving_amount(frm) {
    let amount_sold = frm.doc.amount_sold || 0;
    let exchange_rate = frm.doc.agreed_exchange_rate || 0;
    let selling_currency = frm.doc.selling_currency;
    let converted_to = frm.doc.converted_to;

    // Validate all required fields are present
    if (!selling_currency || !converted_to) {
        frm.set_value('receiving_amount', 0);
        return;
    }

    // If same currency, no conversion needed
    if (selling_currency === converted_to) {
        frm.set_value('receiving_amount', amount_sold);
        frm.set_value('agreed_exchange_rate', 1);
        frappe.show_alert({
            message: `Same currency detected. Exchange rate set to 1.`,
            indicator: 'blue'
        }, 3);
        return;
    }

    // Only calculate if all values are present and valid
    if (amount_sold > 0 && exchange_rate > 0) {
        let receiving_amount = 0;

        // Dynamic calculation based on currency pair
        // The exchange rate represents: 1 unit of selling_currency = X units of converted_to
        receiving_amount = amount_sold * exchange_rate;

        // Round to appropriate decimal places (usually 2 for currency)
        receiving_amount = Math.round(receiving_amount * 100) / 100;

        // Set the calculated value
        frm.set_value('receiving_amount', receiving_amount);

        // Show calculation details
        frappe.show_alert({
            message: `${amount_sold} ${selling_currency} × ${exchange_rate} = ${receiving_amount} ${converted_to}`,
            indicator: 'green'
        }, 4);

    } else if (amount_sold > 0 && exchange_rate <= 0) {
        // Clear receiving amount and show message about missing exchange rate
        frm.set_value('receiving_amount', 0);
        if (exchange_rate <= 0) {
            frappe.show_alert({
                message: `Please enter exchange rate for ${selling_currency} to ${converted_to}`,
                indicator: 'orange'
            }, 3);
        }
    } else {
        // Clear receiving amount if required fields are empty
        frm.set_value('receiving_amount', 0);
    }
}


