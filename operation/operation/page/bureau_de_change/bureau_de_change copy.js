frappe.pages['bureau-de-change'].on_page_load = function(wrapper) {
    var page = frappe.ui.make_app_page({
        parent: wrapper,
        title: '',
        single_column: true
    });

    // Initialize the dashboard
    new BureauDeChangeDashboard(page);
};

class BureauDeChangeDashboard {
    constructor(page) {
        this.page = page;
        this.setup_dashboard();
        this.load_data();
    }

    setup_dashboard() {
        // Add custom CSS
        this.add_custom_styles();

        // Create main container
        this.page.main.html(`
            <div class="bdc-dashboard">
                <!-- Header Section -->
                <div class="bdc-header">
                    <div class="row">
                        <div class="col-md-8">
                            <h2><i class="fa fa-exchange"></i> Bureau De Change Dashboard</h2>
                            <p class="text-muted">Manage your currency exchange transactions</p>
                        </div>
                        <div class="col-md-4 text-right">
                            <button class="btn btn-primary btn-new-transaction">
                                <i class="fa fa-plus"></i> New Transaction
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Statistics Cards -->
                <div class="bdc-stats-section">
                    <div class="row">
                        <div class="col-md-4">
                            <div class="bdc-stat-card bdc-card-primary">
                                <div class="stat-icon"><i class="fa fa-file-text"></i></div>
                                <div class="stat-content">
                                    <h3 class="stat-number" id="total-transactions">0</h3>
                                    <p class="stat-label">Total Transactions</p>
                                </div>
                            </div>
                        </div>
                        <div class="col-md-4">
                            <div class="bdc-stat-card bdc-card-success">
                                <div class="stat-icon"><i class="fa fa-check-circle"></i></div>
                                <div class="stat-content">
                                    <h3 class="stat-number" id="completed-transactions">0</h3>
                                    <p class="stat-label">Completed</p>
                                </div>
                            </div>
                        </div>
                        <div class="col-md-4">
                            <div class="bdc-stat-card bdc-card-warning">
                                <div class="stat-icon"><i class="fa fa-clock-o"></i></div>
                                <div class="stat-content">
                                    <h3 class="stat-number" id="pending-transactions">0</h3>
                                    <p class="stat-label">Pending</p>
                                </div>
                            </div>
                        </div>

                    </div>
                </div>

                <!-- Quick Actions Section -->
                <div class="bdc-actions-section">
                    <div class="row">
                        <div class="col-md-6">
                            <div class="bdc-action-panel">
                                <h4><i class="fa fa-bolt"></i> Quick Actions</h4>
                                <div class="action-buttons">
                                    <button class="btn btn-default btn-action" data-action="new-transaction">
                                        <i class="fa fa-plus-circle"></i> Create Transaction
                                    </button>
                                    <button class="btn btn-default btn-action" data-action="view-all">
                                        <i class="fa fa-list"></i> View All Transactions
                                    </button>
                                    <button class="btn btn-default btn-action" data-action="reports">
                                        <i class="fa fa-bar-chart"></i> View Reports
                                    </button>
                                    <button class="btn btn-default btn-action" data-action="rates">
                                        <i class="fa fa-line-chart"></i> Exchange Rates
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div class="bdc-action-panel">
                                <h4><i class="fa fa-filter"></i> Quick Filters</h4>
                                <div class="filter-buttons">
                                    <button class="btn btn-default btn-filter" data-filter="today">
                                        <i class="fa fa-calendar-o"></i> Today's Transactions
                                    </button>
                                    <button class="btn btn-default btn-filter" data-filter="week">
                                        <i class="fa fa-calendar"></i> This Week
                                    </button>
                                    <button class="btn btn-default btn-filter" data-filter="month">
                                        <i class="fa fa-calendar-plus-o"></i> This Month
                                    </button>
                                    <button class="btn btn-default btn-filter" data-filter="pending">
                                        <i class="fa fa-clock-o"></i> Pending Only
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Recent Transactions Section -->
                <div class="bdc-recent-section">
                    <div class="bdc-section-header">
                        <h4><i class="fa fa-history"></i> Recent Transactions</h4>
                        <button class="btn btn-sm btn-default" id="refresh-data">
                            <i class="fa fa-refresh"></i> Refresh
                        </button>
                    </div>
                    <div class="bdc-table-container">
                        <table class="table table-striped" id="recent-transactions-table">
                            <thead>
                                <tr>
                                    <th>Transaction ID</th>
                                    <th>Date</th>
                                    <th>Seller</th>
                                    <th>Currency Pair</th>
                                    <th>Amount</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody id="recent-transactions-body">
                                <tr>
                                    <td colspan="7" class="text-center">
                                        <i class="fa fa-spinner fa-spin"></i> Loading transactions...
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>

                <!-- Currency Rates Section -->
                <div class="bdc-rates-section">
                    <div class="bdc-section-header">
                        <h4><i class="fa fa-line-chart"></i> Popular Exchange Rates</h4>
                        <small class="text-muted">Last updated: <span id="rates-updated">Loading...</span></small>
                    </div>
                    <div class="row" id="currency-rates3">
                        <div class="col-md-12 text-center">
                            <i class="fa fa-spinner fa-spin"></i> Loading exchange rates...
                        </div>
                    </div>
                </div>
            </div>
        `);

        this.setup_event_handlers();
    }

    add_custom_styles() {
        const styles = `
            <style>
                .bdc-dashboard {
                    padding: 20px;
                }

                .bdc-header {
                    padding: 20px;
                    border-radius: 8px;
                    color: white;
                    margin-bottom: 20px;
                }

                .bdc-header h2 {
                    margin: 0;
                    font-weight: 600;
                }

                .btn-new-transaction {
                    background: rgba(255,255,255,0.2);
                    border: 1px solid rgba(255,255,255,0.3);
                    color: white;
                }

                .btn-new-transaction:hover {
                    background: rgba(255,255,255,0.3);
                    color: white;
                }

                .bdc-stats-section {
                    margin-bottom: 30px;
                }

                .bdc-stat-card {
                    background: white;
                    border-radius: 8px;
                    padding: 20px;
                    box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                    display: flex;
                    align-items: center;
                    margin-bottom: 20px;
                    transition: transform 0.2s;
                }

                .bdc-stat-card:hover {
                    transform: translateY(-2px);
                    box-shadow: 0 4px 15px rgba(0,0,0,0.15);
                }

                .stat-icon {
                    font-size: 2.5em;
                    margin-right: 15px;
                    opacity: 0.8;
                }

                .bdc-card-primary .stat-icon { color: #667eea; }
                .bdc-card-success .stat-icon { color: #28a745; }
                .bdc-card-warning .stat-icon { color: #ffc107; }
                .bdc-card-info .stat-icon { color: #17a2b8; }

                .stat-number {
                    font-size: 1.8em;
                    font-weight: bold;
                    margin: 0;
                    color: #333;
                }

                .stat-label {
                    margin: 5px 0 0 0;
                    color: #666;
                    font-size: 0.9em;
                }

                .bdc-actions-section {
                    margin-bottom: 30px;
                }

                .bdc-action-panel {
                    background: white;
                    border-radius: 8px;
                    padding: 20px;
                    box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                    height: 100%;
                }

                .bdc-action-panel h4 {
                    color: #333;
                    margin-bottom: 15px;
                    padding-bottom: 10px;
                    border-bottom: 2px solid #f0f0f0;
                }

                .action-buttons, .filter-buttons {
                    display: flex;
                    flex-direction: column;
                    gap: 10px;
                }

                .btn-action, .btn-filter {
                    text-align: left;
                    padding: 10px 15px;
                    border: 1px solid #e0e0e0;
                    transition: all 0.2s;
                }

                .btn-action:hover, .btn-filter:hover {
                    background: #f8f9fa;
                    border-color: #667eea;
                    transform: translateX(5px);
                }

                .bdc-recent-section, .bdc-rates-section {
                    background: white;
                    border-radius: 8px;
                    padding: 20px;
                    box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                    margin-bottom: 20px;
                }

                .bdc-section-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 20px;
                    padding-bottom: 10px;
                    border-bottom: 2px solid #f0f0f0;
                }

                .bdc-section-header h4 {
                    margin: 0;
                    color: #333;
                }

                .bdc-table-container {
                    overflow-x: auto;
                }

                .table th {
                    background: #f8f9fa;
                    font-weight: 600;
                    color: #333;
                    border-top: none;
                }

                .status-badge {
                    padding: 4px 8px;
                    border-radius: 12px;
                    font-size: 0.8em;
                    font-weight: 500;
                }

                .status-completed { background: #d4edda; color: #155724; }
                .status-pending { background: #fff3cd; color: #856404; }
                .status-draft { background: #f8d7da; color: #721c24; }

                .currency-rate-card {
                    background: #f8f9fa;
                    border-radius: 6px;
                    padding: 15px;
                    text-align: center;
                    margin-bottom: 15px;
                }

                .currency-pair {
                    font-weight: bold;
                    font-size: 1.1em;
                    color: #333;
                }

                .exchange-rate {
                    font-size: 1.5em;
                    color: #667eea;
                    margin: 5px 0;
                }

                @media (max-width: 768px) {
                    .bdc-stat-card {
                        flex-direction: column;
                        text-align: center;
                    }

                    .stat-icon {
                        margin-right: 0;
                        margin-bottom: 10px;
                    }

                    .action-buttons, .filter-buttons {
                        display: block;
                    }
                }
            </style>
        `;

        $('head').append(styles);
    }

    setup_event_handlers() {
        const self = this;

        // New Transaction button
        this.page.main.find('.btn-new-transaction, [data-action="new-transaction"]').on('click', function() {
            frappe.new_doc('Transaction BDC');
        });

        // View All Transactions
        this.page.main.find('[data-action="view-all"]').on('click', function() {
            frappe.set_route('List', 'Transaction BDC');
        });

        // Reports
        this.page.main.find('[data-action="reports"]').on('click', function() {
            // frappe.set_route('query-report', 'BDC Transaction Summary');
			frappe.msgprint('BDC Transaction Summary coming soon!');
        });

        // Exchange Rates (you can customize this)
        this.page.main.find('[data-action="rates"]').on('click', function() {
            frappe.msgprint('Exchange rates management coming soon!');
        });

        // Filter buttons
        this.page.main.find('.btn-filter').on('click', function() {
            const filter = $(this).data('filter');
            self.apply_filter(filter);
        });

        // Refresh data
        this.page.main.find('#refresh-data').on('click', function() {
            self.load_data();
        });

        // Table row clicks
        this.page.main.on('click', '.view-transaction', function() {
            const transactionId = $(this).data('transaction');
            frappe.set_route('Form', 'Transaction BDC', transactionId);
        });
    }

    apply_filter(filter) {
        let filters = [];
        const today = frappe.datetime.get_today();

        switch(filter) {
            case 'today':
                filters = [['Transaction BDC', 'creation', '>=', today]];
                break;
            case 'week':
                const weekStart = frappe.datetime.add_days(today, -7);
                filters = [['Transaction BDC', 'creation', '>=', weekStart]];
                break;
            case 'month':
                const monthStart = frappe.datetime.add_months(today, -1);
                filters = [['Transaction BDC', 'creation', '>=', monthStart]];
                break;
            case 'pending':
                filters = [['Transaction BDC', 'docstatus', '=', 0]];
                break;
        }

        frappe.set_route('List', 'Transaction BDC', {filters: JSON.stringify(filters)});
    }

    load_data() {
        this.load_statistics();
        this.load_recent_transactions();
        this.load_currency_rates();
    }

    load_statistics() {
        frappe.call({
            method: 'frappe.client.get_list',
            args: {
                doctype: 'Transaction BDC',
                fields: ['name', 'docstatus', 'amount_sold', 'selling_currency'],
                limit_page_length: 0
            },
            callback: (r) => {
                if (r.message) {
                    const transactions = r.message;
                    const total = transactions.length;
                    const completed = transactions.filter(t => t.docstatus === 1).length;
                    const pending = transactions.filter(t => t.docstatus === 0).length;

                    // Calculate total volume (simplified - you may want to convert to base currency)
                    const totalVolume = transactions.reduce((sum, t) => sum + (t.amount_sold || 0), 0);

                    this.page.main.find('#total-transactions').text(total);
                    this.page.main.find('#completed-transactions').text(completed);
                    this.page.main.find('#pending-transactions').text(pending);
                    this.page.main.find('#total-volume').text(totalVolume);
                }
            }
        });
    }

    load_recent_transactions() {
        frappe.call({
            method: 'frappe.client.get_list',
            args: {
                doctype: 'Transaction BDC',
                fields: ['name', 'creation', 'seller', 'selling_currency', 'converted_to', 'amount_sold', 'docstatus'],
                order_by: 'creation desc',
                limit_page_length: 10
            },
            callback: (r) => {
                if (r.message) {
                    this.render_recent_transactions(r.message);
                }
            }
        });
    }

    render_recent_transactions(transactions) {
        const tbody = this.page.main.find('#recent-transactions-body');
        tbody.empty();

        if (transactions.length === 0) {
            tbody.append(`
                <tr>
                    <td colspan="7" class="text-center text-muted">
                        <i class="fa fa-inbox"></i> No transactions found
                    </td>
                </tr>
            `);
            return;
        }

        transactions.forEach(transaction => {
            const statusClass = transaction.docstatus === 1 ? 'completed' :
                               transaction.docstatus === 0 ? 'pending' : 'draft';
            const statusText = transaction.docstatus === 1 ? 'Completed' :
                              transaction.docstatus === 0 ? 'Pending' : 'Draft';

            tbody.append(`
                <tr>
                    <td><strong>${transaction.name}</strong></td>
                    <td>${frappe.datetime.str_to_user(transaction.creation)}</td>
                    <td>${transaction.seller || '-'}</td>
                    <td>${transaction.selling_currency} → ${transaction.converted_to}</td>
                    <td>${frappe.format(transaction.amount_sold, {fieldtype: 'Currency'})}</td>
                    <td><span class="status-badge status-${statusClass}">${statusText}</span></td>
                    <td>
                        <button class="btn btn-xs btn-default view-transaction" data-transaction="${transaction.name}">
                            <i class="fa fa-eye"></i> View
                        </button>
                    </td>
                </tr>
            `);
        });
    }

    load_currency_rates() {
        // Mock exchange rates - replace with actual API call
        const rates = [
            { pair: 'USD/ZAR', rate: '18.50', change: '+0.25' },
            { pair: 'EUR/USD', rate: '1.08', change: '-0.02' },
            { pair: 'GBP/USD', rate: '1.24', change: '+0.01' },
            { pair: 'USD/JPY', rate: '110.25', change: '-0.50' }
        ];

        this.render_currency_rates(rates);
    }

    render_currency_rates(rates) {
        const container = this.page.main.find('#currency-rates');
        container.empty();

        rates.forEach(rate => {
            container.append(`
                <div class="col-md-3">
                    <div class="currency-rate-card">
                        <div class="currency-pair">${rate.pair}</div>
                        <div class="exchange-rate">${rate.rate}</div>
                        <div class="rate-change ${rate.change.startsWith('+') ? 'text-success' : 'text-danger'}">
                            ${rate.change}
                        </div>
                    </div>
                </div>
            `);
        });

        this.page.main.find('#rates-updated').text(frappe.datetime.str_to_user(frappe.datetime.now_datetime()));
    }
}
