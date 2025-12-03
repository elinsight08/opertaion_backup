# Copyright (c) 2025, Tafadzwa Barwa and contributors
# For license information, please see license.txt

import frappe
from frappe.model.document import Document


class Entity(Document):
    def before_naming(self):
        self._set_customer_name()

    def _set_customer_name(self):
        """Set the client name based on client type."""
        if self.entity_type == 'Individual':
            self.entity_name = self.full_name
        elif self.entity_type == 'Corporate':
            self.entity_name = self.corporate_name
        else:
            raise ValueError(f"Invalid entity type: {self.entity_type}")

    def before_save(self):
        """Hook method triggered before saving the document."""
        self._set_customer_name()
