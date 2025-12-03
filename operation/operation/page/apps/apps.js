frappe.pages['apps'].on_page_load = function (wrapper) {
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: '',
		single_column: true
	});

	// if user is not System Manager, show message and return
	if (frappe.user.has_role('Administrator')) {
		// Optional: Add a button to view user status
		// page.add_button('View User Status', function () {
		// 	frappe.call({
		// 		method: 'operation.operation.page.apps.apps.get_users_status',
		// 		freeze: true,
		// 		freeze_message: __('Loading user status...'),
		// 		callback: function (r) {
		// 			if (r.message && r.message.success) {
		// 				let msg = `
		// 				<div style="padding: 10px;">
		// 					<h4>User Status Summary</h4>
		// 					<p><strong>Current User:</strong> ${r.message.current_user}</p>
		// 					<p><strong>Enabled Users:</strong> ${r.message.enabled_count}</p>
		// 					<p><strong>Disabled Users:</strong> ${r.message.disabled_count}</p>
		// 					<hr>
		// 					<h5>Enabled Users:</h5>
		// 					<ul>
		// 						${r.message.enabled_users.map(u => `<li>${u.full_name} (${u.email})</li>`).join('')}
		// 					</ul>
		// 					<h5>Disabled Users:</h5>
		// 					<ul>
		// 						${r.message.disabled_users.map(u => `<li>${u.full_name} (${u.email})</li>`).join('')}
		// 					</ul>
		// 				</div>
		// 			`;

		// 				frappe.msgprint({
		// 					title: __('User Status'),
		// 					message: msg,
		// 					wide: true
		// 				});
		// 			}
		// 		}
		// 	});
		// }).addClass('btn-primary');

		// Add Shutdown System button
		page.add_button('Stop Service ⏻', function () {
			frappe.confirm(
				'Are you sure you want to stop all services?',
				function () {
					// On confirm
					frappe.call({
						method: 'operation.operation.page.apps.apps.disable_all_users',
						freeze: true,
						freeze_message: __('Disabling users...'),
						callback: function (r) {
							if (r.message && r.message.success) {
								frappe.show_alert({
									message: r.message.message,
									indicator: 'green'
								}, 5);

								// Show detailed results
								if (r.message.disabled_count > 0) {
									console.log('Disabled users:', r.message.disabled_users);
								}
								if (r.message.failed_count > 0) {
									console.log('Failed users:', r.message.failed_users);
									frappe.msgprint({
										title: __('Some users failed to disable'),
										message: __('Check console for details'),
										indicator: 'orange'
									});
								}
							}
						},
						error: function (r) {
							frappe.msgprint({
								title: __('Error'),
								message: __('Failed to disable users'),
								indicator: 'red'
							});
						}
					});
				},
				function () {
					// On cancel - do nothing
				}
			);
		}).addClass('btn-danger');

		// Add Enable Users button
		page.add_button('Enable Service 🟢', function () {
			frappe.confirm(
				'Are you sure you want to enable all services?',
				function () {
					// On confirm
					frappe.call({
						method: 'operation.operation.page.apps.apps.enable_all_users',
						freeze: true,
						freeze_message: __('Enabling users...'),
						callback: function (r) {
							if (r.message && r.message.success) {
								frappe.show_alert({
									message: r.message.message,
									indicator: 'green'
								}, 5);

								// Show detailed results
								if (r.message.enabled_count > 0) {
									console.log('Enabled users:', r.message.enabled_users);
								}
								if (r.message.failed_count > 0) {
									console.log('Failed users:', r.message.failed_users);
									frappe.msgprint({
										title: __('Some users failed to enable'),
										message: __('Check console for details'),
										indicator: 'orange'
									});
								}
							}
						},
						error: function (r) {
							frappe.msgprint({
								title: __('Error'),
								message: __('Failed to enable users'),
								indicator: 'red'
							});
						}
					});
				},
				function () {
					// On cancel - do nothing
				}
			);
		}).addClass('btn-primary');

	}



	// Initialize the Products page
	new ProductsPage(page);
};

class ProductsPage {
	constructor(page) {
		this.page = page;
		this.wrapper = this.page.main;
		this.setup_page();
		this.setup_toolbar();
		this.render_products();
	}

	setup_page() {
		// Add custom CSS
		this.add_custom_styles();

		// Create main container
		this.wrapper.html(`
			<div class="products-page-container">
				<div class="products-header">
					<div class="products-label">Services</div>
					<h1 class="main-title">Apps</h1>
				</div>
				<div class="products-grid"></div>
			</div>
		`);

		this.$container = this.wrapper.find('.products-page-container');
		this.$grid = this.wrapper.find('.products-grid');
	}

	setup_toolbar() {
		// Add primary action
		// this.page.set_primary_action('Explore Apps', () => {
		// 	frappe.set_route('marketplace');
		// }, 'fa fa-external-link');

		// Add secondary actions
		// this.page.add_action_item('Refresh', () => {
		// 	this.render_products();
		// 	frappe.show_alert('Products refreshed');
		// }, 'fa fa-refresh');

		// this.page.add_action_item('Documentation', () => {
		// 	window.open('https://docs.frappe.io', '_blank');
		// }, 'fa fa-book');

		// this.page.add_action_item('Community', () => {
		// 	window.open('https://discuss.frappe.io', '_blank');
		// }, 'fa fa-users');
	}

	render_products() {
		const products = this.get_products();
		const products_html = products.map(product => this.get_product_card_html(product)).join('');
		this.$grid.html(products_html);

		// Bind click events
		this.bind_product_events();
	}

	get_products() {
		return [
			{
				name: 'remittance',
				title: 'Remittance',
				description: 'Send money across borders',
				icon: 'fa-chart-line',
				color: 'erpnext',
				url: '/app/my-page',
				installed: true
			},
			{
				name: 'bdc_forex_trade',
				title: 'BDC Forex Trade',
				description: 'Bureau De Change',
				icon: 'fa-cube',
				color: 'framework',
				url: '/app/bureau-de-change',
				installed: false
			},
			{
				name: 'operating_expenses',
				title: 'Opex & Capex',
				description: 'Manage expenses',
				icon: 'fa-users',
				color: 'hr',
				url: '/app/capex-opex',
				installed: false
			},
			{
				name: 'cloud',
				title: 'MTA Transactions',
				description: 'Money Transfer Agency service',
				icon: 'fa-cloud',
				color: 'cloud',
				url: '/app/money-transfer',
				installed: false
			},
			{
				name: 'agency_banking',
				title: 'Agency Banking',
				description: 'Agency Banking Transactions',
				icon: 'fa-graduation-cap',
				color: 'learning',
				url: '/app/agency-banking-trans',
				installed: false
			},
			{
				name: '',
				title: 'Retail - BDC',
				description: 'BDC Retail Operations',
				icon: 'fa-handshake',
				color: 'learning',
				url: '/app/retail-bd',
				installed: false
			}

		];
	}

	get_product_card_html(product) {
		const installed_badge = product.installed ?
			'<span class="badge badge-success badge-sm">Installed</span>' : '';

		return `
			<div class="product-card" data-product="${product.name}" tabindex="0">
				<div class="product-header">
					<div class="product-icon ${product.color}">
						<i class="fa ${product.icon}"></i>
					</div>
					<div class="product-info">
						<div class="product-title-row">
							<h3>${product.title}</h3>
							${installed_badge}
						</div>
						<p>${product.description}</p>
					</div>
				</div>

			</div>
		`;
	}

	bind_product_events() {
		// Card click events
		this.$grid.find('.product-card').off('click').on('click', (e) => {
			if (e.target.tagName === 'BUTTON') return; // Don't trigger on button clicks

			const $card = $(e.currentTarget);
			const product_name = $card.data('product');
			const product = this.get_products().find(p => p.name === product_name);

			this.handle_product_click(product);
		});

		// Button click events
		this.$grid.find('[data-action]').off('click').on('click', (e) => {
			e.preventDefault();
			e.stopPropagation();

			const $btn = $(e.currentTarget);
			const action = $btn.data('action');
			const product_name = $btn.closest('.product-card').data('product');
			const product = this.get_products().find(p => p.name === product_name);

			this.handle_product_action(action, product);
		});

		// Keyboard navigation
		this.$grid.find('.product-card').off('keydown').on('keydown', (e) => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				$(e.currentTarget).click();
			}
		});
	}

	handle_product_click(product) {
		// Show product details dialog
		// this.show_product_details(product);
		if (product.installed){
			window.location.href = product.url;
		}else{
			frappe.msgprint("Coming Soon")
		}

		// frappe.set_route(product.url);
	}

	handle_product_action(action, product) {
		switch (action) {
			case 'install':
				this.install_product(product);
				break;
			case 'configure':
				this.configure_product(product);
				break;
			case 'learn-more':
				window.open(product.url, '_blank');
				break;
		}
	}

	install_product(product) {
		frappe.confirm(
			`Install ${product.title}?`,
			() => {
				frappe.show_alert({
					message: `Installing ${product.title}...`,
					indicator: 'blue'
				});

				// Simulate installation
				setTimeout(() => {
					frappe.show_alert({
						message: `${product.title} installed successfully!`,
						indicator: 'green'
					});

					// Update the product as installed
					product.installed = true;
					this.render_products();
				}, 2000);
			}
		);
	}

	configure_product(product) {
		// Navigate to product configuration
		if (product.name === 'erpnext') {
			frappe.set_route('modules');
		} else if (product.name === 'framework') {
			frappe.set_route('app-store');
		} else {
			frappe.show_alert(`${product.title} configuration not available`);
		}
	}

	show_product_details(product) {
		const dialog = new frappe.ui.Dialog({
			title: product.title,
			fields: [
				{
					fieldtype: 'HTML',
					fieldname: 'product_details'
				}
			],
			primary_action: function () {
				window.open(product.url, '_blank');
			},
			primary_action_label: 'Learn More'
		});

		const details_html = `
			<div class="product-details">
				<div class="product-detail-header">
					<div class="product-detail-icon ${product.color}">
						<i class="fa ${product.icon}"></i>
					</div>
					<div>
						<h4>${product.title}</h4>
						<p class="text-muted">${product.description}</p>
						${product.installed ? '<span class="badge badge-success">Installed</span>' : '<span class="badge badge-secondary">Not Installed</span>'}
					</div>
				</div>
				<div class="mt-3">
					<h6>About</h6>
					<p>${this.get_product_description(product.name)}</p>
				</div>
				<div class="mt-3">
					<h6>Features</h6>
					<ul>
						${this.get_product_features(product.name).map(feature => `<li>${feature}</li>`).join('')}
					</ul>
				</div>
			</div>
		`;

		dialog.fields_dict.product_details.$wrapper.html(details_html);
		dialog.show();
	}

	get_product_description(product_name) {
		const descriptions = {};
		return descriptions[product_name] || 'Powerful application built on Frappe Framework.';
	}

	get_product_features(product_name) {
		const features = {};
		return features[product_name] || ['Modern Interface', 'Mobile Friendly', 'Customizable', 'Open Source'];
	}

	add_custom_styles() {
		if (!$('#products-page-styles').length) {
			$('head').append(`
				<style id="products-page-styles">
					.products-page-container {
						padding: 30px 40px;
						max-width: 1200px;
						margin: 0 auto;
					}

					.products-header {
						margin-bottom: 40px;
					}

					.products-label {
						font-size: 12px;
						font-weight: 600;
						text-transform: uppercase;
						letter-spacing: 1px;
						color: var(--text-muted);
						margin-bottom: 8px;
					}

					.main-title {
						font-size: 32px;
						font-weight: 700;
						color: var(--heading-color);
						margin: 0;
					}

					.products-grid {
						display: grid;
						grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
						gap: 20px;
					}

					.product-card {
						background: var(--bg-color);
						border: 1px solid var(--border-color);
						border-radius: 12px;
						padding: 5px;
						transition: all 0.3s ease;
						cursor: pointer;
						position: relative;
					}

					.product-card:hover {
						transform: translateY(-2px);
						box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
						border-color: var(--primary-color);
					}

					.product-card:focus {
						outline: 2px solid var(--primary-color);
						outline-offset: 2px;
					}

					.product-header {
						display: flex;
						align-items: flex-start;
						margin-bottom: 20px;
					}

					.product-icon {
						width: 48px;
						height: 48px;
						border-radius: 8px;
						display: flex;
						align-items: center;
						justify-content: center;
						margin-right: 16px;
						font-size: 20px;
						color: white;
						flex-shrink: 0;
					}

					.product-info {
						flex: 1;
						min-width: 0;
					}

					.product-title-row {
						display: flex;
						align-items: center;
						gap: 10px;
						margin-bottom: 4px;
						flex-wrap: wrap;
					}

					.product-info h3 {
						font-size: 18px;
						font-weight: 600;
						color: var(--heading-color);
						margin: 0;
					}

					.product-info p {
						font-size: 14px;
						color: var(--text-muted);
						margin: 0;
						line-height: 1.4;
					}

					.product-actions {
						display: flex;
						gap: 8px;
						flex-wrap: wrap;
					}

					.product-actions .btn {
						border-radius: 6px;
						font-size: 13px;
						padding: 6px 12px;
					}

					/* Product specific colors */
					.erpnext { background: #4f46e5; }
					.framework { background: #64748b; }
					.hr { background: #10b981; }
					.cloud { background: #0ea5e9; }
					.learning { background: #059669; }
					.insights { background: #0891b2; }
					.crm { background: #ec4899; }
					.helpdesk { background: #8b5cf6; }
					.builder { background: #3730a3; }
					.lending { background: #16a34a; }
					.gameplan { background: #f59e0b; }
					.books { background: #059669; }

					.product-details {
						padding: 10px 0;
					}

					.product-detail-header {
						display: flex;
						align-items: center;
						gap: 15px;
						margin-bottom: 20px;
					}

					.product-detail-icon {
						width: 60px;
						height: 60px;
						border-radius: 12px;
						display: flex;
						align-items: center;
						justify-content: center;
						font-size: 24px;
						color: white;
					}

					.product-details h4 {
						margin: 0 0 5px 0;
						font-size: 20px;
						font-weight: 600;
					}

					.product-details h6 {
						font-weight: 600;
						margin-bottom: 10px;
						color: var(--heading-color);
					}

					.product-details ul {
						margin: 0;
						padding-left: 20px;
					}

					.product-details li {
						margin-bottom: 5px;
						color: var(--text-color);
					}

					@media (max-width: 768px) {
						.products-page-container {
							padding: 20px;
						}

						.products-grid {
							grid-template-columns: 1fr;
							gap: 16px;
						}

						.main-title {
							font-size: 24px;
						}

						.product-card {
							padding: 20px;
						}

						.product-icon {
							width: 40px;
							height: 40px;
							font-size: 18px;
						}

						.product-actions {
							flex-direction: column;
						}

						.product-actions .btn {
							width: 100%;
						}
					}
				</style>
			`);
		}
	}
}
