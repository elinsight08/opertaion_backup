frappe.ui.form.on("Transaction BDC", {
    refresh(frm) {
		frm.set_query('seller', function() {
            return {
                filters: { is_seller: 1 },
                query: "operation.operation.doctype.transaction_bdc.transaction_bdc.get_seller_detail"
            };
        });

        frm.set_query('buyer', 'buyer_amount', function() {
            return {
                // filters: {'individual': frm.doc.policyholder}
                filters: { is_buyer: 1 },
                query: "operation.operation.doctype.transaction_bdc.transaction_bdc.get_buyer_detail"
            };
        });
        // Set initial calculation on form load
        calculate_receiving_amount(frm);
        calculate_all_buyer_amounts(frm);

		// Update both main doctype and child table column headers based on converted_to value
        update_amount_column_header(frm);
        update_receiving_amount_label(frm);

		// Add custom button to create payment entry
        if (frm.doc.docstatus === 1 && frm.doc.status !== 'Completed') {  // Only show for submitted documents
            frm.add_custom_button(__('Create Payment Entry'), function() {
                show_payment_dialog(frm);
            }).addClass('btn-primary');
        }
    },
	validate: function(frm) {
        // 5. Custom business logic validation
		console.log("Validating totals...", frm.doc.total_amount, frm.doc.receiving_amount);
        if (frm.doc.total_amount !== frm.doc.receiving_amount) {
			console.log("Totals do not match!_________________________");
            frappe.msgprint({
				title: __('Error'),
				indicator: 'red',
				message: `Error: Buyer total (${frm.doc.total_amount}) doesn't match amount sold (${frm.doc.receiving_amount})`,
			});
			frappe.validated = false;
			return;
        }
    },


	// convert to currency
    amount_sold(frm) {
        calculate_receiving_amount(frm);
    },

    agreed_exchange_rate(frm) {
        calculate_receiving_amount(frm);
        // Recalculate all buyer amounts when exchange rate changes
        calculate_all_buyer_amounts(frm);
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
        calculate_all_buyer_amounts(frm);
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
        calculate_all_buyer_amounts(frm);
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

// Child table events for Selected Buyer
frappe.ui.form.on("Selected Buyer", {
	buyer(frm, cdt, cdn) {
        validate_duplicate_buyer(frm, cdt, cdn);
    },
    amount(frm, cdt, cdn) {
        calculate_to_receive(frm, cdt, cdn);
        update_total_amounts(frm);
    },

    buyers_add(frm, cdt, cdn) {
        // When a new row is added, calculate if exchange rate exists
        calculate_to_receive(frm, cdt, cdn);
    },

    buyers_remove(frm) {
        // Recalculate totals when a row is removed
        update_total_amounts(frm);
    }
});

function validate_duplicate_buyer(frm, cdt, cdn) {
    let current_row = locals[cdt][cdn];
    let selected_buyer = current_row.buyer;

    if (!selected_buyer) {
        return; // No buyer selected yet
    }

	// Check if buyer is same as seller
    if (frm.doc.seller && selected_buyer === frm.doc.seller) {
        // Clear the selection
        // frappe.model.set_value(cdt, cdn, 'buyer', '');
        // frappe.model.set_value(cdt, cdn, 'amount_sold', 0);
        // frappe.model.set_value(cdt, cdn, 'receiving_amount', 0);

        // Show error message
        frappe.show_alert({
            message: `Cannot select "${selected_buyer}" as buyer. Seller and buyer cannot be the same entity.`,
            indicator: 'red'
        }, 6);

        // Show detailed message box
        frappe.msgprint({
            title: __('Invalid Selection'),
            indicator: 'red',
            message: __(`The selected buyer "<strong>${selected_buyer}</strong>" is the same as the seller. A entity cannot buy from themselves in the same transaction.<br><br>Please select a different buyer.`)
        });

        return false;
    }

    // Check for duplicates
    let duplicate_found = false;
    let duplicate_count = 0;

    if (frm.doc.buyer_amount) {
        frm.doc.buyer_amount.forEach(function(row) {
            if (row.buyer === selected_buyer) {
                duplicate_count++;
                if (row.name !== cdn) { // Different row but same buyer
                    duplicate_found = true;
                }
            }
        });
    }

    if (duplicate_found) {
        // Clear the duplicate selection
        frappe.model.set_value(cdt, cdn, 'buyer', '');
        frappe.model.set_value(cdt, cdn, 'amount', 0);
        frappe.model.set_value(cdt, cdn, 'to_receive', 0);

        // Show error message
        frappe.show_alert({
            message: `Buyer "${selected_buyer}" is already selected in another row. Each buyer can only be selected once.`,
            indicator: 'red'
        }, 5);

        // Also show a message box for more prominence
        frappe.msgprint({
            title: __('Duplicate Buyer'),
            indicator: 'red',
            message: __(`The buyer "<strong>${selected_buyer}</strong>" has already been selected in this transaction. Please choose a different buyer or modify the existing entry.`)
        });

        return false;
    }

    return true;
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

function calculate_to_receive(frm, cdt, cdn) {
    let row = locals[cdt][cdn];
    let amount = row.amount || 0;
    let exchange_rate = frm.doc.agreed_exchange_rate || 0;
    let selling_currency = frm.doc.selling_currency;
    let converted_to = frm.doc.converted_to;
	let buying_rate = frm.doc.buying_rate || 0;

    if (amount > 0 && exchange_rate > 0) {
        let to_receive = amount / buying_rate;

        // Round to appropriate decimal places
        to_receive = Math.round(to_receive * 100) / 100;

        // Set the calculated value in the child table row
        frappe.model.set_value(cdt, cdn, 'to_receive', to_receive);

    } else {
        // Clear the receiving amount if required fields are empty
        frappe.model.set_value(cdt, cdn, 'to_receive', 0);

        if (amount > 0 && exchange_rate <= 0) {
            frappe.show_alert({
                message: `Please set exchange rate first to calculate buyer amounts`,
                indicator: 'orange'
            }, 3);
        }
    }
}

function calculate_all_buyer_amounts(frm) {
    // Recalculate all buyer receiving amounts when exchange rate changes
    if (frm.doc.buyer_amount) {
        frm.doc.buyer_amount.forEach(function(row) {
            if (row.amount > 0) {
                calculate_to_receive(frm, row.doctype, row.name);
            }
        });
    }
    frm.refresh_field('buyer_amount');
}

function update_total_amounts(frm) {
    // Optional: Update total amounts based on buyer amounts
    let total_amount = 0;
    let total_to_receive = 0;

    if (frm.doc.buyer_amount) {
        frm.doc.buyer_amount.forEach(function(row) {
            total_amount += row.amount || 0;
            total_to_receive += row.to_receive || 0;
        });
    }

    // You can optionally set these totals to parent fields if they exist
    frm.set_value('total_amount', total_amount);
    frm.set_value('total_to_receive', total_to_receive);

    // Show validation if buyer totals don't match parent amounts
    if (total_amount > 0 && frm.doc.receiving_amount > 0) {
		console.log("Total Amount from Buyers:", total_amount);
		console.log("Amount Sold in Parent:", frm.doc.receiving_amount);
        if (Math.abs(total_amount - frm.doc.receiving_amount) > 0.01) {
            frappe.show_alert({
                message: `Warning: Buyer total (${total_amount}) doesn't match amount sold (${frm.doc.receiving_amount})`,
                indicator: 'red'
            }, 5);

			return false;
        }
    }
}

function show_payment_dialog(frm) {
    let dialog = new frappe.ui.Dialog({
        title: __('Payment Entry'),
        fields: [
            {
                fieldname: 'branch',
                label: __('Branch'),
                fieldtype: 'Link',
                options: 'Branch',
                read_only: 1,
                reqd: 1,
                default: frm.doc.branch
            },
            {
                fieldname: 'selling_currency',
                label: __('Selling Currency'),
                fieldtype: 'Link',
                options: 'Currency',
                read_only: 1,
                reqd: 1,
                default: frm.doc.selling_currency
            },
            {
                fieldname: 'mode_of_payment',
                label: __('Mode of Payment'),
                fieldtype: 'Select',
                options: 'Cash\nBank Transfer',
                reqd: 1
            },
            {
                fieldname: 'bank',
                label: __('Bank'),
                fieldtype: 'Select',
                options: 'ZB Bank\nCBZ Bank',
                depends_on: 'eval:doc.mode_of_payment=="Bank Transfer"',
                mandatory_depends_on: 'eval:doc.mode_of_payment=="Bank Transfer"'
            },
            {
                fieldname: 'amount_sold',
                label: __('Amount Sold'),
                fieldtype: 'Currency',
                read_only: 1,
                reqd: 1,
                default: frm.doc.amount_sold || 0
            },
            {
                fieldname: 'amount',
                label: __('Margin Amount'),
                fieldtype: 'Currency',
                read_only: 1,
                reqd: 1,
                default: frm.doc.margin || 0
            },
            {
                fieldname: 'converted_to',
                label: __('Converted To Currency'),
                fieldtype: 'Link',
                options: 'Currency',
                read_only: 1,
                reqd: 1,
                default: frm.doc.converted_to
            },
            {
                fieldname: 'receiving_amount',
                label: __('Receiving Amount'),
                fieldtype: 'Currency',
                read_only: 1,
                reqd: 1,
                default: frm.doc.receiving_amount || 0
            },
            {
                fieldname: 'posting_date',
                label: __('Posting Date'),
                fieldtype: 'Date',
                reqd: 1,
                default: frappe.datetime.get_today()
            }
        ],
        primary_action_label: __('Create Payment'),
        primary_action: function(values) {
            create_payment_entry(frm, values, dialog);
        }
    });
    dialog.show();
}

function create_payment_entry(frm, values, dialog) {
    frappe.call({
        method: 'frappe.client.submit',
        args: {
            doc: {
                doctype: 'BDC Mode of Payment',
                mode_of_payment: values.mode_of_payment,
				selling_currency: values.selling_currency,
				amount: values.amount,
				branch: values.branch,
				bank:values.bank,
                reference: frm.doc.name,
				posting_date: values.posting_date
            }
        },
        freeze: true,
        freeze_message: __('Creating Payment Entry...'),
        callback: function(r) {
            if (r.message) {
                dialog.hide();
                frappe.msgprint({
                    title: __('Success'),
                    message: __('Payment Entry created successfully'),
                    indicator: 'green'
                });
                frm.reload_doc();
            }
        },
        error: function(r) {
            frappe.msgprint({
                title: __('Error'),
                message: __('Failed to create Payment Entry'),
                indicator: 'red'
            });
        }
    });
}
