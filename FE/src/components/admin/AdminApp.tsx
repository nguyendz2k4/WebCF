"use client";
import Link from "next/link";
import dynamic from 'next/dynamic';
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LayoutDashboard, Package, Layers3, Warehouse, ShoppingBag, Users, FileText, MessagesSquare, CreditCard, ArrowRight, Search, X, Menu, LogOut, Coffee, Check, ShieldCheck, ExternalLink } from "lucide-react";
import { configs, createEmptyData, type Dataset, type Row } from "./model";
import { loadAdminData, adminMutation } from './admin-api';
import { apiRequest, ApiError, errorMessage } from "@/lib/api-client";
import { parseSession } from "@/lib/contracts";
import AdminPasswordForm from './AdminPasswordForm';
import type { User } from "@/types";
import LoginSecurityFields, { RecoveryCodes } from '@/components/shared/LoginSecurityFields';
import { securityFields, type LoginSecurity } from '@/lib/login-security';
import { Modal } from './AdminPrimitives';
const loadingData = () => <div className="adm-empty" role="status">Đang tải dữ liệu…</div>;
const Dashboard = dynamic(() => import('./AdminDashboard'), { loading: loadingData });
const Manager = dynamic(() => import('./AdminManager'), { loading: loadingData });

const nav = [
  ["dashboard", "Tổng quan", LayoutDashboard],
  ["products", "Sản phẩm", Package],
  ["reviews", "Đánh giá sản phẩm", MessagesSquare],
  ["categories", "Danh mục", Layers3],
  ["brands", "Thương hiệu", Layers3],
  ["inventory", "Tồn kho", Warehouse],
  ["orders", "Đơn hàng", ShoppingBag],
  ["customers", "Khách hàng", Users],
  ["articles", "Bài viết", FileText],
  ["contacts", "Liên hệ & tư vấn", MessagesSquare],
  ["payments", "Thanh toán", CreditCard],
] as const;
const descriptions = [
  "Tổng quan hoạt động kinh doanh của Aura, ngay trong tầm tay.",
];
export default function AdminApp({ section, initialUser }: { section: string; initialUser: User | null }) {
  const router = useRouter();
  const [data, setData] = useState<Dataset>(createEmptyData);
  const [permissions, setPermissions] = useState<string[]>([]);
  const [ready, setReady] = useState(section === "login");
  const [authenticated, setAuthenticated] = useState(!!initialUser);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const mutationLock = useRef(false);
  const [loginChallenge, setLoginChallenge] = useState<LoginSecurity | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const lastVerifiedAt = useRef<number>(initialUser ? Date.now() : 0);
  useEffect(() => {
    const expired = () => { lastVerifiedAt.current = 0; setAuthenticated(false); setData(createEmptyData()); router.replace("/admin/login"); router.refresh(); };
    let active = true;
    const verify = () => {
      if (section === 'login' || document.visibilityState !== 'visible') return;
      if (Date.now() - lastVerifiedAt.current < 2 * 60 * 1000) return;
      apiRequest('/admin/auth/me').then(value => {
        if (!active) return;
        if (!parseSession(value).isAdmin) expired();
        else lastVerifiedAt.current = Date.now();
      }).catch(error => {
        if (!active) return;
        if (error instanceof ApiError && [401, 403].includes(error.status)) expired();
        else setLoadError(errorMessage(error));
      });
    };
    window.addEventListener('aura:admin-session-expired', expired);
    document.addEventListener('visibilitychange', verify);
    return () => { active = false; window.removeEventListener('aura:admin-session-expired', expired); document.removeEventListener('visibilitychange', verify); };
  }, [router, section]);
  useEffect(() => {
    if (section === "login" || !authenticated) return;
    const controller = new AbortController();
    setReady(false);
    setLoadError("");
    loadAdminData(section, controller.signal)
      .then(value => { if (!controller.signal.aborted) { setData(value.data); setPermissions(value.permissions); } })
      .catch(error => {
        if (!controller.signal.aborted) { setData(createEmptyData()); setLoadError(errorMessage(error)); }
      }).finally(() => { if (!controller.signal.aborted) setReady(true); });
    return () => controller.abort();
  }, [section, authenticated, revision]);
  useEffect(() => {
    if (notice) { const timer = setTimeout(() => setNotice(""), 5500); return () => clearTimeout(timer); }
  }, [notice]);
  async function commit(resource: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', row: Row) {
    if (mutationLock.current) return false;
    mutationLock.current = true;
    setBusy(true);
    try {
      const mutation = adminMutation(resource, method, row);
      await apiRequest(mutation.path, { method: mutation.method, body: mutation.body, ...(method === 'POST' ? { idempotencyKey: row.id } : {}) });
      setNotice("Đã lưu thay đổi.");
      setRevision(value => value + 1);
      return true;
    } catch (error) { setNotice(errorMessage(error)); return false; }
    finally { mutationLock.current = false; setBusy(false); }
  }
  async function enter(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutationLock.current) return;
    mutationLock.current = true;
    const form = event.currentTarget;
    const values = new FormData(form);
    setBusy(true); setNotice("");
    try {
      const result = await apiRequest<LoginSecurity>('/admin/auth/login', { method: 'POST', body: { email: values.get('email'), password: values.get('password'), rememberMe: values.get('rememberMe') === 'on', ...securityFields(values, loginChallenge) } });
      if (result.requiresMfa || result.requiresPasswordChange) { setLoginChallenge(previous => ({ ...previous, ...result, setupToken: result.setupToken ?? previous?.setupToken, sharedKey: result.sharedKey ?? previous?.sharedKey })); return; }
      const session = parseSession(await apiRequest('/admin/auth/me'));
      if (!session.isAdmin) throw new ApiError(403);
      lastVerifiedAt.current = Date.now();
      form.reset();
      setLoginChallenge(null);
      if (result.recoveryCodes?.length) { setRecoveryCodes(result.recoveryCodes); return; }
      router.replace('/admin'); router.refresh();
    } catch (error) { setNotice(errorMessage(error)); }
    finally { mutationLock.current = false; setBusy(false); }
  }
  async function logout() {
    if (mutationLock.current) return;
    mutationLock.current = true; setBusy(true);
    try {
      try { await apiRequest('/admin/auth/logout', { method: 'POST' }); }
      catch (error) { if (!(error instanceof ApiError && error.status === 401)) throw error; }
      setAuthenticated(false); setData(createEmptyData());
      router.replace('/admin/login'); router.refresh();
    } catch (error) { setNotice(errorMessage(error)); }
    finally { mutationLock.current = false; setBusy(false); }
  }
  if (section !== 'login' && !authenticated) return <div className="admin-root adm-loading">Đang kiểm tra phiên đăng nhập…</div>;
  if (section === "login")
    return (
      <div className="admin-root adm-login">
        <section className="adm-login-story">
          <Link href="/" className="adm-brand">
            aura<span>COFFEE SOLUTIONS</span>
          </Link>
          <div>
            <span className="adm-eyebrow">AURA WORKSPACE / 01</span>
            <h1>
              Mỗi ngày vận hành.
              <br />
              Một bước tiến mới.
            </h1>
            <p>
              Không gian quản trị dành cho những người đứng sau mỗi trải nghiệm
              cà phê.
            </p>
            <div className="adm-login-art">
              <Coffee size={110} strokeWidth={0.8} />
              <span>CRAFTED FOR BETTER DAYS</span>
            </div>
          </div>
          <small>© 2026 Aura Coffee Solutions</small>
        </section>
        <section className="adm-login-form">
          <div className="adm-login-box">
            <span className="adm-login-mark">
              <ShieldCheck size={26} />
            </span>
            <span className="adm-eyebrow">CHÀO MỪNG TRỞ LẠI</span>
            <h2>Đăng nhập quản trị</h2>
            <p>Truy cập không gian điều hành của bạn.</p>
            {recoveryCodes ? <RecoveryCodes codes={recoveryCodes} onDone={() => { setRecoveryCodes(null); router.replace('/admin'); router.refresh(); }} /> : <form onSubmit={enter}>
              <label>
                Email quản trị
                <input
                  type="email"
                  name="email"
                  maxLength={254}
                  placeholder="Nhập email quản trị"
                  required
                  autoComplete="username"
                />
              </label>
              <label>
                Mật khẩu
                <input
                  type="password"
                  name="password"
                  maxLength={128}
                  placeholder="Nhập mật khẩu"
                  required
                  autoComplete="current-password"
                  minLength={1}
                />
              </label>
              <LoginSecurityFields challenge={loginChallenge} />
              {loginChallenge && <button type="button" onClick={() => setLoginChallenge(null)}>Bắt đầu xác minh lại</button>}
              <label style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 400, marginTop: 4 }}>
                <input type="checkbox" name="rememberMe" defaultChecked style={{ width: 16, height: 16, margin: 0 }} />
                <span>Duy trì đăng nhập trên thiết bị này (14 ngày)</span>
              </label>
              <button className="adm-primary" type="submit" disabled={busy}>
                {busy ? "Đang đăng nhập…" : "Đăng nhập"} <ArrowRight size={16} />
              </button>
            </form>}
            <Link href="/admin/forgot-password" className="adm-back">Quên mật khẩu?</Link>
            <Link href="/" className="adm-back">
              ← Trở về cửa hàng
            </Link>
            {notice && <p role="status">{notice}</p>}
          </div>
        </section>
      </div>
    );
  const title = section === "dashboard" ? "Tổng quan" : configs[section]?.title;
  return (
    <div className="admin-root">
      {passwordOpen && <Modal title="Đổi mật khẩu" close={() => setPasswordOpen(false)}><AdminPasswordForm mode="change" /></Modal>}
      <aside className={`adm-sidebar ${mobile ? "is-open" : ""}`}>
        <div className="adm-sidebar-top">
          <Link href="/admin" className="adm-brand">
            aura<span>ADMIN WORKSPACE</span>
          </Link>
          <button
            className="adm-icon adm-mobile"
            aria-label="Đóng menu"
            onClick={() => setMobile(false)}
          >
            <X />
          </button>
        </div>
        <div className="adm-workspace">
          <div className="adm-workspace-icon">
            <Coffee size={21} />
          </div>
          <div>
            <strong>Aura Coffee</strong>
            <small>Không gian quản trị</small>
          </div>
          <span className="adm-live" />
        </div>
        <span className="adm-nav-label">KHÔNG GIAN LÀM VIỆC</span>
        <nav>
          {permissions.includes('Permissions.Seo.View') && <Link href="/admin/seo" onClick={() => setMobile(false)}><Search size={19} /><span>SEO từng trang</span></Link>}
          {nav.map(([key, label, Icon], i) => (
            <Link
              key={key}
              href={key === "dashboard" ? "/admin" : `/admin/${key}`}
              onClick={() => setMobile(false)}
              className={`${section === key ? "active" : ""} ${i === 6 ? "adm-nav-break" : ""}`}
            >
              <Icon size={19} />
              <span>{label}</span>
              {key === "contacts" && (
                <em>
                  {data.contacts.filter((r) => r.status === "Mới").length}
                </em>
              )}
            </Link>
          ))}
        </nav>
        <div className="adm-sidebar-bottom">
          <Link href="/" target="_blank" rel="noopener noreferrer">
            Xem cửa hàng <ExternalLink size={15} />
          </Link>
          <button onClick={() => { setPasswordOpen(true); setMobile(false); }}><ShieldCheck size={17} />Đổi mật khẩu</button>
          <button onClick={logout} disabled={busy}><LogOut size={17} />Đăng xuất</button>
        </div>
      </aside>
      {mobile && (
        <button
          className="adm-scrim"
          aria-label="Đóng menu"
          onClick={() => setMobile(false)}
        />
      )}
      <div className="adm-main">
        <header className="adm-topbar">
          <div>
            <button
              className="adm-icon adm-mobile"
              onClick={() => setMobile(true)}
              aria-label="Mở menu"
            >
              <Menu />
            </button>
            <span>Workspace</span>
            <span className="adm-slash">/</span>
            <strong>{title}</strong>
          </div>
          <div>
            <span className="adm-environment">Quản trị cửa hàng</span>
            <span className="adm-top-divider" />
            <span className="adm-avatar">AD</span>
            <span className="adm-user">
              {initialUser?.name}<small>Quản trị viên</small>
            </span>
          </div>
        </header>
        <main className="adm-content">
          <div className="adm-page-heading">
            <div>
              <span className="adm-eyebrow">
                {section === "dashboard"
                  ? "HIỆU SUẤT KINH DOANH"
                  : "QUẢN LÝ CỬA HÀNG"}
              </span>
              <h1>
                {title}
                <span>.</span>
              </h1>
              <p>
                {section === "dashboard"
                  ? descriptions[0]
                  : configs[section]?.description}
              </p>
            </div>
          </div>
          {!ready ? <div className="adm-empty" role="status">Đang tải dữ liệu…</div> : loadError ? (
            <div className="adm-empty" role="alert"><p>{loadError}</p><button className="adm-secondary" onClick={() => setRevision(value => value + 1)}>Thử lại</button></div>
          ) : section === "dashboard" ? (
            <Dashboard data={data} />
          ) : (
            <Manager
              key={section}
              section={section}
              data={data}
              commit={commit}
              notify={setNotice}
              busy={busy}
              permissions={permissions}
              onProductSaved={() => { setNotice('Đã lưu sản phẩm.'); setRevision(v => v + 1); }}
            />
          )}
          <footer className="adm-footer">
            <span>Aura Workspace © 2026</span>
            <span>Được tạo cho một ngày vận hành hiệu quả.</span>
          </footer>
        </main>
      </div>
      {notice && (
        <div className="adm-toast" role="status">
          <Check size={18} />
          {notice}
          <button aria-label="Đóng thông báo" onClick={() => setNotice("")}>
            <X size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
