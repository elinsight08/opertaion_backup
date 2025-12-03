# Copyright (c) 2025, Tafadzwa Barwa and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document
from  remittance.utils.mails import custom_send_mail



class TransactionBDC(Document):
    def send_bdc_mail(self, all_assignees):
        if self.docstatus == 0:
            frappe.enqueue(
                custom_send_mail,
                recipient=all_assignees,
                subject= f"Subject: New Approval Request, transaction no. {self.name} - Beurea De Change Transaction",
                content="Content: A new BDC Transaction requires your approval. Please log in to the system to review and take necessary action.",
            )
        elif self.docstatus == 1:
            frappe.enqueue(
                custom_send_mail,
                recipient=all_assignees,
                subject= f"Subject: Approved BDC Transaction, transaction no. {self.name} - Beurea De Change Transaction",
                content="Content: The BDC Transaction has been approved.",
            )
    def notify_users(self):
        # Send email notification
        # frappe.sendmail(
        #     recipients=['user@example.com'],
        #     subject='Transaction BDC Approved',
        #     message=f'Transaction {self.name} has been approved'
        # )

        # Or send system notification
        from frappe.desk.doctype.notification_log.notification_log import make_notification_logs
        notification_doc = {
            'subject': f'Transaction {self.name} Approved',
            'email_content': f'Transaction {self.name} has been Approved successfully.',
            'document_type': self.doctype,
            'document_name': self.name,
            'type': 'Alert'  # Can be 'Alert', 'Share', 'Assignment', 'Mention'
        }

        # List of users to notify
        users = get_workflow_user_emails()

        make_notification_logs(notification_doc, users)

    def on_submit(self):
        """Called when the document is submitted"""
        # Get all assignees from workflow
        all_assignees = get_workflow_user_emails()

        if all_assignees:
            # Send email notification
            self.send_bdc_mail(all_assignees)
    def after_insert(self):
        """Called after a new document is created"""
        # Get all assignees from workflow
        all_assignees = get_workflow_user_emails()

        if all_assignees:
            # Send email notification
            self.send_bdc_mail(all_assignees)

    def on_update(self):
        # Send notification to specific users
        if self.docstatus == 1:
            self.notify_users()
        if self.workflow_state == "Rejected":
             
            # Send rejection notification to creator
            frappe.enqueue(
                custom_send_mail,
                recipient=[self.owner],
                subject=f"BDC Transaction {self.name} Rejected",
                content=f"Your BDC Transaction {self.name} has been rejected by {frappe.session.user}."
            )
    

    def tota_margin(self):
        self.margin = self.amount_sold - self.total_to_receive




    def validate(self):
        # Check if workflow exists before fetching


        if self.buying_rate < self.agreed_exchange_rate:
            frappe.throw("Buying rate cannot be less than selling rate.")
        if self.total_amount > self.receiving_amount:
            frappe.throw("Total amount from buyers cannot exceed the amount sold.")
        if self.receiving_amount != self.total_amount:
            frappe.throw("Total amount from buyers must equal the amount sold.")
        self.tota_margin()
    def before_save(self):
        if self.selling_currency == self.converted_to:
            frappe.throw("Selling Currency and Buying Currency cannot be the same.")

@frappe.whitelist()
def get_seller_detail(doctype, txt, searchfield, start, page_len, filters):

    """Return packages with title and premium for dropdown display"""
    customer = frappe.db.sql("""
        SELECT name, phone_number,entity_name
        FROM `tabEntity`
        WHERE is_seller =  %(is_seller)s
        AND enabled = 1
        AND (
            name LIKE %(txt)s
            OR phone_number LIKE %(txt)s
            OR entity_name  LIKE %(txt)s
        )
        ORDER BY name
        LIMIT %(start)s, %(page_len)s
    """, {
        'is_seller': filters.get('is_seller'),
        'txt': '%' + txt + '%',
        'start': start,
        'page_len': page_len
    }, as_dict=True)

    return [[
        c.name,
        f"{c.phone_number}, \n\n{c.entity_name} "
    ] for c in customer]




@frappe.whitelist()
def get_buyer_detail(doctype, txt, searchfield, start, page_len, filters):

    """Return packages with title and premium for dropdown display"""
    customer = frappe.db.sql("""
        SELECT name, phone_number,entity_name
        FROM `tabEntity`
        WHERE is_buyer =  %(is_buyer)s
        AND enabled = 1
        AND (
            name LIKE %(txt)s
            OR phone_number LIKE %(txt)s
            OR entity_name  LIKE %(txt)s
        )
        ORDER BY name
        LIMIT %(start)s, %(page_len)s
    """, {
        'is_buyer': filters.get('is_buyer'),
        'txt': '%' + txt + '%',
        'start': start,
        'page_len': page_len
    }, as_dict=True)

    return [[
        c.name,
        f"{c.phone_number}, \n\n{c.entity_name} "
    ] for c in customer]






def get_workflow_users():
    """Get all users for roles defined in BDC Transaction workflow"""

    # Get workflow document
    workflow = frappe.get_doc("Workflow", "BDC Transaction")

    # Extract unique roles from states (allow_edit) and transitions (allowed)
    roles = list(set(
        [s.allow_edit for s in workflow.states if s.allow_edit] +
        [t.allowed for t in workflow.transitions if t.allowed]
    ))

    # Remove None or empty values
    roles = [role for role in roles if role]

    if not roles:
        return []

    # Query to get all users with any of these roles
    query = """
        SELECT DISTINCT u.name, u.email, u.full_name
        FROM `tabUser` u
        INNER JOIN `tabHas Role` hr ON hr.parent = u.name
        WHERE hr.role IN ({roles})
        AND u.enabled = 1
        AND u.name NOT IN ('Administrator', 'Guest')
    """.format(roles=', '.join(['%s'] * len(roles)))

    users = frappe.db.sql(query, tuple(roles), as_dict=1)

    print("Workflow Roles==================:", roles)
    print("Users==================:", users)

    return users


def get_workflow_user_emails():
    """Get only email addresses of users in workflow"""
    users = get_workflow_users()
    emails = [user.email for user in users if user.get('email')]
    return list(set(emails))
