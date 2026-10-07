import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { DeleteAccountForm } from "@/components/delete-account-form";
import { ChangePasswordForm } from "@/components/change-password-form";
import { SessionControls } from "@/components/session-controls";
import { ProfileSettingsForm } from "@/components/profile-settings-form";
import { ChangeEmailForm } from "@/components/change-email-form";
import { requireUser } from "@/app/auth-user";
import { authEmailReady } from "@/lib/auth-email";
import { isAdmin } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ email_verification?: string; email_delivery_failed?: string; error?: string }> }) {
  const user = await requireUser("/settings");
  const params = await searchParams;
  let admin = false;
  try {
    admin = await isAdmin(user.userId, user.email);
  } catch {
    return <main className="site-shell"><SiteHeader active="me"/><div className="content-wrap inner-content"><div className="inline-alert" role="alert">계정 정보를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.</div></div></main>;
  }

  return <main className="site-shell"><SiteHeader active="me"/><div className="content-wrap inner-content">
    <Link className="back-link" href="/me">← 내 취향으로</Link>
    <div className="page-heading">
      <p className="section-kicker">ACCOUNT SETTINGS</p>
      <h1>계정 관리</h1>
      <p>프로필과 로그인 보안을 관리할 수 있습니다.</p>
    </div>
    {params.email_delivery_failed === "1" ? <p className="inline-alert" role="alert">새 이메일로 확인 메일을 보내지 못했습니다. 잠시 후 이메일 변경을 다시 요청해 주세요.</p> : params.error ? <p className="inline-alert" role="alert">이메일 확인 링크를 사용할 수 없습니다. 링크가 만료되었거나 이미 사용되었을 수 있으니 이메일 변경을 다시 요청해 주세요.</p> : params.email_verification === "1" ? <p className="inline-info" role="status">이메일 확인 링크를 처리했습니다. 변경 여부는 아래 현재 주소에서 확인하세요. 아직 이전 주소라면 새 이메일로 보낸 확인 링크도 열어 주세요.</p> : null}
    <nav className="settings-links" aria-label="계정 설정 메뉴">
      <a href="#profile">프로필</a>
      <a href="#email">이메일</a>
      <a href="#password">비밀번호</a>
      <a href="#sessions">로그인 기기</a>
      <a href="#delete-account">계정 삭제</a>
    </nav>

    <section id="profile" className="method-panel settings-panel" aria-labelledby="settings-profile-title">
      <p className="section-kicker">PROFILE</p>
      <h2 id="settings-profile-title">표시 이름</h2>
      <p>내 취향 페이지와 계정 화면에 표시되는 이름입니다.</p>
      <ProfileSettingsForm initialName={user.displayName} />
    </section>

    <section id="email" className="method-panel settings-panel" aria-labelledby="settings-email-title">
      <p className="section-kicker">EMAIL</p>
      <h2 id="settings-email-title">이메일 주소</h2>
      <p>현재 로그인 이메일: <span className="settings-account-email">{user.email}</span></p>
      <p>새 주소를 확인하기 전까지 현재 주소로 로그인할 수 있습니다.</p>
      <ChangeEmailForm currentEmail={user.email} available={authEmailReady()} />
    </section>

    <section id="password" className="method-panel settings-panel" aria-labelledby="settings-password-title">
      <p className="section-kicker">SECURITY</p>
      <h2 id="settings-password-title">비밀번호 변경</h2>
      <p>현재 비밀번호를 확인하고 새 비밀번호로 변경합니다. 변경 시 다른 기기의 로그인은 해제됩니다.</p>
      <ChangePasswordForm />
      <p>현재 비밀번호를 잊었다면 <Link href="/forgot-password">비밀번호 재설정</Link>을 이용해 주세요.</p>
    </section>

    <section id="sessions" className="method-panel settings-panel" aria-labelledby="settings-sessions-title">
      <p className="section-kicker">SESSIONS</p>
      <h2 id="settings-sessions-title">로그인 기기</h2>
      <p>다른 기기에서 로그인한 세션을 종료할 수 있습니다. 지금 사용 중인 기기는 유지됩니다.</p>
      <SessionControls />
    </section>

    <section id="delete-account" className="method-panel settings-panel settings-danger" aria-labelledby="delete-account-title">
      <p className="section-kicker">DANGER ZONE</p>
      <h2 id="delete-account-title">계정과 내 데이터 삭제</h2>
      {admin ? <p>관리자 계정은 이 화면에서 삭제할 수 없습니다.</p> : <>
        <p>삭제하면 로그인 정보, 저장한 영화, 작성한 평점·리뷰·신고가 영구적으로 지워지고 모든 기기에서 로그아웃됩니다. 되돌릴 수 없습니다.</p>
        <p>본인 확인을 위해 현재 비밀번호와 확인 문구를 입력해 주세요.</p>
        <DeleteAccountForm />
      </>}
    </section>
  </div></main>;
}
