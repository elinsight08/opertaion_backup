// In your app's public/js/custom.js or in a client script
frappe.router.on('change', () => {
    if (frappe.get_route_str() === 'apps') {
        $('.body-sidebar-container.expanded').hide();
    } else {
        $('.body-sidebar-container.expanded').show();
    }
});

// Also check on initial load
$(document).ready(() => {
    if (frappe.get_route_str() === 'apps') {
        $('.body-sidebar-container.expanded').hide();
    }
});
