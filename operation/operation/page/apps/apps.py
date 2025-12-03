import frappe
from frappe import _

@frappe.whitelist()
def disable_all_users():
    """
    API Endpoint: Disable all users except current session user and Administrator.

    Usage:
        POST /api/method/your_app.your_module.disable_all_users

    Returns:
        dict: Status and details of disabled users
    """
    # Check if current user has Administrator role
    if "Administrator" not in frappe.get_roles():
        frappe.throw(_("Only Administrator can disable users"), frappe.PermissionError)

    # Get current user
    current_user = frappe.session.user

    # Get all enabled users excluding current user and Administrator
    users_to_disable = frappe.get_all(
        "User",
        filters={
            "enabled": 1,
            "name": ["not in", [current_user, "Administrator"]]
        },
        fields=["name", "email", "full_name"]
    )

    if not users_to_disable:
        return {
            "success": True,
            "message": "No users to disable",
            "disabled_count": 0,
            "disabled_users": []
        }

    disabled_users = []
    failed_users = []

    for user in users_to_disable:
        try:
            user_doc = frappe.get_doc("User", user.name)
            user_doc.enabled = 0
            user_doc.save(ignore_permissions=True)
            disabled_users.append({
                "name": user.name,
                "email": user.email,
                "full_name": user.full_name
            })
        except Exception as e:
            failed_users.append({
                "name": user.name,
                "email": user.email,
                "error": str(e)
            })
            frappe.log_error(
                message=f"Error disabling user {user.name}: {str(e)}",
                title="User Disable Error"
            )

    frappe.db.commit()

    message = _("Successfully disabled {0} user(s)").format(len(disabled_users))
    if failed_users:
        message += _(". Failed to disable {0} user(s)").format(len(failed_users))

    return {
        "success": True,
        "message": message,
        "disabled_count": len(disabled_users),
        "failed_count": len(failed_users),
        "disabled_users": disabled_users,
        "failed_users": failed_users
    }


@frappe.whitelist()
def enable_all_users():
    """
    API Endpoint: Enable all disabled users (except Administrator if disabled).

    Usage:
        POST /api/method/your_app.your_module.enable_all_users

    Returns:
        dict: Status and details of enabled users
    """
    # Check if current user has Administrator role
    if "Administrator" not in frappe.get_roles():
        frappe.throw(_("Only Administrator can enable users"), frappe.PermissionError)

    # Get all disabled users
    users_to_enable = frappe.get_all(
        "User",
        filters={
            "enabled": 0,
            "name": ["!=", "Guest"]  # Never enable Guest user
        },
        fields=["name", "email", "full_name"]
    )

    if not users_to_enable:
        return {
            "success": True,
            "message": "No users to enable",
            "enabled_count": 0,
            "enabled_users": []
        }

    enabled_users = []
    failed_users = []

    for user in users_to_enable:
        try:
            user_doc = frappe.get_doc("User", user.name)
            user_doc.enabled = 1
            user_doc.save(ignore_permissions=True)
            enabled_users.append({
                "name": user.name,
                "email": user.email,
                "full_name": user.full_name
            })
        except Exception as e:
            failed_users.append({
                "name": user.name,
                "email": user.email,
                "error": str(e)
            })
            frappe.log_error(
                message=f"Error enabling user {user.name}: {str(e)}",
                title="User Enable Error"
            )

    frappe.db.commit()

    message = _("Successfully enabled {0} user(s)").format(len(enabled_users))
    if failed_users:
        message += _(". Failed to enable {0} user(s)").format(len(failed_users))

    return {
        "success": True,
        "message": message,
        "enabled_count": len(enabled_users),
        "failed_count": len(failed_users),
        "enabled_users": enabled_users,
        "failed_users": failed_users
    }


@frappe.whitelist()
def get_users_status():
    """
    API Endpoint: Get current status of all users.

    Usage:
        GET /api/method/your_app.your_module.get_users_status

    Returns:
        dict: Summary of enabled and disabled users
    """
    if "Administrator" not in frappe.get_roles():
        frappe.throw(_("Only Administrator can view user status"), frappe.PermissionError)

    enabled_users = frappe.get_all(
        "User",
        filters={"enabled": 1, "name": ["!=", "Guest"]},
        fields=["name", "email", "full_name"],
        order_by="full_name"
    )

    disabled_users = frappe.get_all(
        "User",
        filters={"enabled": 0, "name": ["!=", "Guest"]},
        fields=["name", "email", "full_name"],
        order_by="full_name"
    )

    return {
        "success": True,
        "current_user": frappe.session.user,
        "enabled_count": len(enabled_users),
        "disabled_count": len(disabled_users),
        "enabled_users": enabled_users,
        "disabled_users": disabled_users
    }



# // Disable all users
# frappe.call({
#     method: 'your_app.api.user_management.disable_all_users',
#     callback: function(r) {
#         console.log(r.message);
#         frappe.msgprint(`Disabled ${r.message.disabled_count} users`);
#     }
# });

# // Enable all users
# frappe.call({
#     method: 'your_app.api.user_management.enable_all_users',
#     callback: function(r) {
#         console.log(r.message);
#         frappe.msgprint(`Enabled ${r.message.enabled_count} users`);
#     }
# });

# // Get status
# frappe.call({
#     method: 'your_app.api.user_management.get_users_status',
#     callback: function(r) {
#         console.log('Enabled:', r.message.enabled_count);
#         console.log('Disabled:', r.message.disabled_count);
#     }
# });
