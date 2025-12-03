# Copyright (c) 2025, Tafadzwa Barwa and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from frappe import _

class BDCModeofPayment(Document):
	pass


class TillManager:
    """Helper class to manage till operations"""

    def __init__(self):
        self.selected_till = None
        self._cache_selected_till()

    def _cache_selected_till(self):
        """Cache the selected till to avoid repeated DB queries"""
        self.selected_till = frappe.db.get_value(
            "Teller",
            filters={"email": frappe.session.user},
            fieldname="select_till"
        )
        if not self.selected_till:
            frappe.throw(_("You must have a till selected to perform this action."))

    def get_till_balance(self, field_name: str = "current_balance") -> float:
        """Get current balance for a specific field"""
        return frappe.db.get_value("Till", self.selected_till, field_name) or 0

    def update_till_balance(self, field_name: str, new_balance: float):
        """Update till balance for a specific field"""
        frappe.db.set_value("Till", self.selected_till, field_name, new_balance)

    def adjust_balance(self, field_name: str, amount: float, operation: str):
        """Adjust balance by amount (add or subtract)"""
        current_balance = self.get_till_balance(field_name)

        if operation == "add":
            new_balance = current_balance + amount
        elif operation == "subtract":
            new_balance = current_balance - amount
        else:
            raise ValueError(f"Invalid operation: {operation}")

        self.update_till_balance(field_name, new_balance)

        # Log the balance change for audit trail
        frappe.logger().info(
            f"Till {self.selected_till}: {field_name} {operation}ed {amount}. "
            f"Previous: {current_balance}, New: {new_balance}"
        )

    def update_bank_balance(self, bank_name: str, amount: float, operation: str, branch_name: str, currency: str = 'USD'):
        """Update bank balance in Till's Bank child table"""
        branch_doc = frappe.get_doc("Branch", branch_name)

        # Find the bank row in child table
        bank_row = None
        for row in branch_doc.get("banks", []):
            if row.parent == branch_name and row.parenttype == "Branch":
                bank_row = row
                break

        # If bank row doesn't exist, create it
        if not bank_row:
            bank_row = branch_doc.append("banks", {
                "zig_amount": 0,
                "usd_amount": 0
            })

        # Calculate new amount
        current_zig_amount = bank_row.zig_amount or 0
        current_usd_amount = bank_row.usd_amount or 0

        if operation == "add":
            if currency == "USD":
                new_amount_usd_amount = current_usd_amount + amount
            else:
                new_amount_zig_amount = current_zig_amount + amount
        elif operation == "subtract":
            if currency == "USD":
                new_amount_usd_amount = current_usd_amount - amount
            else:
                new_amount_zig_amount = current_zig_amount - amount

        else:
            raise ValueError(f"Invalid operation: {operation}")

        if currency == "USD":
            bank_row.usd_amount = new_amount_usd_amount
        else:
            bank_row.zig_amount = new_amount_zig_amount
        branch_doc.save(ignore_permissions=True)

        # Log the change
        # frappe.logger().info(
        #     f"Till {self.selected_till}: Bank {bank_name} {operation}ed {amount}. "

        # )

    def get_company_from_branch(self, branch_name: str) -> str:
        """Get company name from branch"""
        if not branch_name:
            frappe.throw(_("Branch is required to determine company"))

        company = frappe.db.get_value("Branch", branch_name, "company")
        if not company:
            frappe.throw(_("Company not found for branch: {0}").format(branch_name))

        return company

    def update_company_bank_balance(self, company: str, bank_name: str, amount: float, operation: str, currency: str = 'USD'):
        """Update bank balance in Company's Bank child table"""
        company_doc = frappe.get_doc("Company", company)

        # Find the bank row in child table
        bank_row = None
        for row in company_doc.get("banks", []):
            if row.parent == company and row.parenttype == "Company":
                bank_row = row
                break

        # If bank row doesn't exist, create it
        if not bank_row:
            bank_row = company_doc.append("banks", {
                "zig_amount": 0,
                "usd_amount": 0
            })

        # Calculate new amount
        current_zig_amount = bank_row.zig_amount or 0
        current_usd_amount = bank_row.usd_amount or 0

        if operation == "add":
            if currency == "USD":
                new_amount_usd_amount = current_usd_amount + amount
            else:
                new_amount_zig_amount = current_zig_amount + amount
        elif operation == "subtract":
            if currency == "USD":
                new_amount_usd_amount = current_usd_amount - amount
            else:
                new_amount_zig_amount = current_zig_amount - amount

        else:
            raise ValueError(f"Invalid operation: {operation}")

        if currency == "USD":
            bank_row.usd_amount = new_amount_usd_amount
        else:
            bank_row.zig_amount = new_amount_zig_amount
        company_doc.save(ignore_permissions=True)

        # Log the change
        frappe.logger().info(
            f"Company {company}: Bank {bank_name} {operation}ed {amount}. "
            # f"Previous: {current_amount}, New: {new_amount}"
        )


def update_bdc_balance(doc, method):
    """
    Update balances based on mode of payment:
    - Cash: Update cash_balance in Till
    - CBZ Bank: Update amount in Bank child table of Till
    - ZB Bank: Update amount in Bank child table of Company
    """
    parent_doc = frappe.get_doc("Transaction BDC", doc.reference)
    if parent_doc:
        parent_doc.db_set('status', 'Completed')
        frappe.db.commit()
        print("Updating BDC Balance...", doc.name)

    # Initialize TillManager
    till_manager = TillManager()
    print("Till Manager Initialized", doc)
    # Get payment details from doc
    mode_of_payment = doc.mode_of_payment
    amount = doc.amount or 0
    operation = "add"  # Change to "subtract" for refunds/reversals, or add as needed

    if not mode_of_payment:
        frappe.throw(_("Mode of Payment is required"))

    # Handle different payment modes
    print("mode of payment...............", mode_of_payment)
    if mode_of_payment == "Cash":
        # Update cash balance in Till
        till_manager.adjust_balance("current_balance", amount, operation)
        frappe.msgprint(_("Cash balance updated in Till"))

    elif mode_of_payment == "Bank Transfer":
        print("............................ddd...........", doc.bank)
        if doc.bank == "CBZ Bank":
            # Update CBZ Bank in Branch's Bank child table
            print("--------------------------", doc.bank)
            till_manager.update_bank_balance("CBZ Bank", amount, operation, doc.branch, doc.selling_currency)
            frappe.msgprint(_("CBZ Bank balance updated in Till"))
            # frappe.db.commit()

        elif doc.bank == "ZB Bank":
            # Get company from branch
            if not doc.branch:
                frappe.throw(_("Branch is required for ZB Bank transactions"))

            company = till_manager.get_company_from_branch(doc.branch)
            print("Company.............", company)
            # Update ZB Bank in Company's Bank child table
            till_manager.update_company_bank_balance(company, "ZB Bank", amount, operation, doc.selling_currency)
            frappe.msgprint(_("ZB Bank balance updated in Company: {0}").format(company))

    else:
        frappe.msgprint(_("Payment mode {0} is not configured for balance updates").format(mode_of_payment))

    # Commit the changes
    frappe.db.commit()
