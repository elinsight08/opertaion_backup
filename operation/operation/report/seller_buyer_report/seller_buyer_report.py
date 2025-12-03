# Copyright (c) 2025, Your Company and contributors
# For license information, please see license.txt

import frappe
from frappe import _
from frappe.utils import flt

def execute(filters=None):
    # Check user branch permissions
    user_branches = get_user_branch_permissions()
    
    # If user has no branch permissions, allow full access
    if not user_branches:
        columns = get_columns()
        data = get_data(filters, user_branches)
        return columns, data
    
    # If user is locked to certain branches, check if they're trying to access other branches
    if filters and filters.get("branch"):
        requested_branch = filters.get("branch")
        if requested_branch not in user_branches:
            # User trying to access branch they don't have permission for
            columns = get_columns()
            data = [{"transaction_id": _("Nothing to show"), "seller": _("You don't have permission to view data from this branch")}]
            return columns, data
    
    # Apply user's branch restrictions to filters
    if user_branches and len(user_branches) == 1:
        # User has only one branch, automatically filter by it
        if not filters:
            filters = {}
        filters["branch"] = user_branches[0]
    
    columns = get_columns()
    data = get_data(filters, user_branches)
    
    return columns, data

def get_user_branch_permissions():
    """Get list of branches user has permission to access"""
    user = frappe.session.user
    
    # Check if user has any branch permissions
    user_permissions = frappe.db.sql("""
        SELECT DISTINCT for_value 
        FROM `tabUser Permission` 
        WHERE user = %s 
        AND allow = 'Branch' 
        AND applicable_for IS NULL
    """, (user,), as_dict=True)
    
    if not user_permissions:
        # User has no branch permissions - full access
        return None
    
    # User has branch permissions - return list of allowed branches
    return [perm.for_value for perm in user_permissions]

def get_columns():
    """Define report columns"""
    return [
        {
            "fieldname": "transaction_id",
            "label": _("Transaction ID"),
            "fieldtype": "Link",
            "options": "Transaction BDC",
            "width": 150
        },
        {
            "fieldname": "posting_date",
            "label": _("Date"),
            "fieldtype": "Date",
            "width": 100
        },
        {
            "fieldname": "seller",
            "label": _("Seller"),
            "fieldtype": "Data",
            "width": 150
        },
        {
            "fieldname": "amount_sold",
            "label": _("Amount Sold"),
            "fieldtype": "Currency",
            "width": 120
        },
        {
            "fieldname": "selling_currency",
            "label": _("Selling Currency"),
            "fieldtype": "Data",
            "width": 120
        },
        {
            "fieldname": "agreed_exchange_rate",
            "label": _("Agreed Exchange Rate"),
            "fieldtype": "Float",
            "width": 140,
            "precision": 4
        },
        {
            "fieldname": "converted_to",
            "label": _("Converted To"),
            "fieldtype": "Data",
            "width": 120
        },
        {
            "fieldname": "receiving_amount",
            "label": _("Receiving Amount"),
            "fieldtype": "Currency",
            "width": 130
        },
        {
            "fieldname": "margin",
            "label": _("Margin"),
            "fieldtype": "Currency",
            "width": 100
        },
        {
            "fieldname": "branch",
            "label": _("Branch"),
            "fieldtype": "Link",
            "options": "Branch",
            "width": 130
        },
        {
            "fieldname": "buyer_name",
            "label": _("Buyer Name"),
            "fieldtype": "Data",
            "width": 150
        },
        {
            "fieldname": "amount_offered",
            "label": _("Amount Offered"),
            "fieldtype": "Currency",
            "width": 130
        },
        {
            "fieldname": "buying_rate",
            "label": _("Buying Rate"),
            "fieldtype": "Float",
            "width": 110,
            "precision": 4
        },
        {
            "fieldname": "received",
            "label": _("Received"),
            "fieldtype": "Currency",
            "width": 120
        }
    ]

def get_data(filters, user_branches=None):
    """Fetch and process report data"""
    if not filters:
        filters = {}
    
    # Set USD as default selling currency if not specified
    if not filters.get("selling_currency"):
        filters["selling_currency"] = "USD"
    
    conditions = get_conditions(filters, user_branches)
    
    # Check if user has no access
    if conditions == "0":
        return [{"transaction_id": _("Nothing to show"), "seller": _("You don't have permission to view data from other branches")}]
    
    # Main query for Transaction BDC
    query = """
        SELECT 
            t.name as transaction_id,
            t.posting_date,
            t.entity_name as seller,
            t.amount_sold,
            t.selling_currency,
            t.agreed_exchange_rate,
            t.converted_to,
            t.receiving_amount,
            t.margin,
            t.buying_rate,
            t.branch
        FROM 
            `tabTransaction BDC` t
        WHERE 
            {conditions}
        ORDER BY 
            t.posting_date DESC, t.name ASC
    """.format(conditions=conditions)
    
    try:
        transactions = frappe.db.sql(query, filters, as_dict=True)
    except Exception as e:
        frappe.log_error(f"Error in Retail BDC Report: {str(e)}")
        return [{"transaction_id": _("Error"), "seller": _("An error occurred while generating the report")}]
    
    data = []
    grand_total_sold = 0
    grand_total_received = 0
    grand_total_margin = 0
    grand_total_offered = 0
    grand_total_buyer_received = 0
    
    for trans in transactions:
        # Get buyers from child table
        buyers = get_buyers(trans.transaction_id)
        
        if buyers:
            # First row with transaction details and first buyer
            first_buyer = buyers[0]
            row = {
                "transaction_id": trans.transaction_id,
                "posting_date": trans.posting_date,
                "seller": trans.seller,
                "amount_sold": flt(trans.amount_sold, 2),
                "selling_currency": trans.selling_currency,
                "agreed_exchange_rate": flt(trans.agreed_exchange_rate, 4),
                "converted_to": trans.converted_to,
                "receiving_amount": flt(trans.receiving_amount, 2),
                "margin": flt(trans.margin, 2),
                "buying_rate": flt(trans.buying_rate, 4),
                "branch": trans.branch,
                "buyer_name": first_buyer.get("buyer_name"),
                "amount_offered": flt(first_buyer.get("amount"), 2),
                "received": flt(first_buyer.get("to_receive"), 2)
            }
            data.append(row)
            
            # Track totals
            grand_total_sold += flt(trans.amount_sold, 2)
            grand_total_received += flt(trans.receiving_amount, 2)
            grand_total_margin += flt(trans.margin, 2)
            grand_total_offered += flt(first_buyer.get("amount"), 2)
            grand_total_buyer_received += flt(first_buyer.get("to_receive"), 2)
            
            # Additional buyers (if any) - shown under same transaction
            for buyer in buyers[1:]:
                buyer_row = {
                    "transaction_id": "",  # Empty to show it's part of same transaction
                    "posting_date": None,
                    "seller": "",
                    "amount_sold": None,
                    "selling_currency": "",
                    "agreed_exchange_rate": None,
                    "converted_to": "",
                    "receiving_amount": None,
                    "margin": None,
                    "buying_rate": None,
                    "branch": "",
                    "buyer_name": buyer.get("buyer_name"),
                    "amount_offered": flt(buyer.get("amount"), 2),
                    "received": flt(buyer.get("to_receive"), 2),
                    "is_child_row": True
                }
                data.append(buyer_row)
                
                grand_total_offered += flt(buyer.get("amount"), 2)
                grand_total_buyer_received += flt(buyer.get("to_receive"), 2)
        else:
            # Transaction without buyers
            row = {
                "transaction_id": trans.transaction_id,
                "posting_date": trans.posting_date,
                "seller": trans.seller,
                "amount_sold": flt(trans.amount_sold, 2),
                "selling_currency": trans.selling_currency,
                "agreed_exchange_rate": flt(trans.agreed_exchange_rate, 4),
                "converted_to": trans.converted_to,
                "receiving_amount": flt(trans.receiving_amount, 2),
                "margin": flt(trans.margin, 2),
                "buying_rate": flt(trans.buying_rate, 4),
                "branch": trans.branch,
                "buyer_name": "",
                "amount_offered": None,
                "received": None
            }
            data.append(row)
            
            grand_total_sold += flt(trans.amount_sold, 2)
            grand_total_received += flt(trans.receiving_amount, 2)
            grand_total_margin += flt(trans.margin, 2)
    
    # Add grand total row
    if data and data[0].get("transaction_id") not in [_("Nothing to show"), _("Error")]:
        data.append({
            "transaction_id": "",
            "posting_date": None,
            "seller": "<b>Grand Total</b>",
            "amount_sold": grand_total_sold,
            "selling_currency": "",
            "agreed_exchange_rate": None,
            "converted_to": "",
            "receiving_amount": grand_total_received,
            "margin": grand_total_margin,
            "buying_rate": None,
            "branch": "",
            "buyer_name": "",
            "amount_offered": grand_total_offered,
            "received": grand_total_buyer_received,
            "is_total": True
        })
    
    return data

def get_buyers(transaction_id):
    """Get buyers from buyer_amount child table"""
    buyers = frappe.db.sql("""
        SELECT 
            buyer_name,
            amount,
            to_receive
        FROM 
            `tabSelected Buyer`
        WHERE 
            parent = %s
            AND parenttype = 'Transaction BDC'
        ORDER BY 
            idx
    """, (transaction_id,), as_dict=True)
    
    return buyers

def get_conditions(filters, user_branches=None):
    """Build SQL conditions based on filters and user permissions"""
    conditions = ["t.docstatus != 2"]  # Exclude cancelled
    
    # Apply branch restrictions based on user permissions
    if user_branches is not None:
        # User has specific branch permissions
        if user_branches:
            # User is restricted to specific branches
            branches_str = ", ".join([f"'{branch}'" for branch in user_branches])
            conditions.append(f"t.branch IN ({branches_str})")
        else:
            # User has no branch permissions - full access
            pass
    else:
        # User has no branch permissions in User Permission doctype - full access
        pass
    
    # Date range filter
    if filters.get("from_date"):
        conditions.append("t.posting_date >= %(from_date)s")
    
    if filters.get("to_date"):
        conditions.append("t.posting_date <= %(to_date)s")
    
    # Transaction ID filter
    if filters.get("transaction_id"):
        conditions.append("t.name = %(transaction_id)s")
    
    # Branch filter (only if user has permission for that branch)
    if filters.get("branch") and user_branches:
        if filters.get("branch") in user_branches:
            conditions.append("t.branch = %(branch)s")
        else:
            # User doesn't have permission for this branch - return no results
            return "0"
    
    # Selling Currency filter (USD as default)
    if filters.get("selling_currency"):
        conditions.append("t.selling_currency = %(selling_currency)s")
    
    # Converted To filter
    if filters.get("converted_to"):
        conditions.append("t.converted_to = %(converted_to)s")
    
    return " AND ".join(conditions) if conditions else "1=1"