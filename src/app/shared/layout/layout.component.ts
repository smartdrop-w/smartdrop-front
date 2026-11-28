import { Component, OnInit } from '@angular/core';
import { Router, RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { CommonModule } from '@angular/common';
import { LanguageService } from '../language/language.service';
import { AuthService } from '../../iam/infrastructure/services/auth.service';

interface NavItem {
  labelKey: string;
  icon: string;
  route: string;
  badge: string | null;
}

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, CommonModule],
  templateUrl: './layout.component.html',
  styleUrls: ['./layout.component.scss'],
})
export class LayoutComponent implements OnInit {
  private readonly customerNavItems: NavItem[] = [
    { labelKey: 'dashboard', icon: 'grid', route: '/app/dashboard', badge: null },
    { labelKey: 'alerts', icon: 'bell', route: '/app/alerts', badge: null },
    { labelKey: 'reports', icon: 'bar-chart', route: '/app/reports', badge: null },
    { labelKey: 'business', icon: 'briefcase', route: '/app/business', badge: null },
    { labelKey: 'support', icon: 'help-circle', route: '/app/support', badge: null },
    { labelKey: 'billing', icon: 'credit-card', route: '/app/billing', badge: null },
    { labelKey: 'profile', icon: 'user', route: '/app/profile', badge: null },
  ];

  private readonly adminNavItems: NavItem[] = [
    { labelKey: 'adminOverview', icon: 'grid', route: '/app/admin/overview', badge: null },
    { labelKey: 'adminUsersRoles', icon: 'users', route: '/app/admin/users', badge: null },
    { labelKey: 'adminFleetConfig', icon: 'cpu', route: '/app/admin/fleet', badge: null },
    { labelKey: 'adminIncidentsSupport', icon: 'bell', route: '/app/admin/incidents', badge: null },
    { labelKey: 'adminOpsAudit', icon: 'briefcase', route: '/app/admin/operations', badge: null },
    { labelKey: 'profile', icon: 'user', route: '/app/profile', badge: null },
  ];

  navItems: NavItem[] = [];
  isAdminMode = false;

  constructor(
    private router: Router,
    public language: LanguageService,
    private authService: AuthService,
  ) {}

  ngOnInit() {
    this.isAdminMode = this.authService.isAdmin();
    this.navItems = this.isAdminMode ? [...this.adminNavItems] : [...this.customerNavItems];
  }

  logout() {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  get userName() {
    return this.authService.getCurrentUser().fullName;
  }

  get userEmail() {
    return this.authService.getCurrentUser().email;
  }
}
