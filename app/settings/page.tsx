import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { DeleteAccountForm } from "@/components/delete-account-form";
import { requireUser } from "@/app/auth-user";
import { isAdmin } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const user = await requireUser("/settings");
  let admin = false;
  try { admin = await isAdmin(user.userId, user.email); }
  catch { return <main className="site-shell"><SiteHeader active="me"/><div className="content-wrap inner-content"><div className="inline-alert" role="alert">계정 정보를 확인할 수 없습니다. 잠시 후 다시 시도해 주세요.</div></div></main>; }
  return <main className="site-shell"><SiteHeader active="me"/><div className="content-wrap inner-content">
    <Link className="back-link" href="/me">← 내 취향으로</Link>
    <div className="page-heading"><p className="section-kicker">ACCOUNT SETTINGS</p><h1>계정 관리</h1><p>{user.email}</p></div>
    <section className="method-panel" aria-labelledby="delete-account-title">
      <h2 id="delete-account-title">계정과 내 데이터 삭제</h2>
      {admin ? <p>관리자 계정은 이 화면에서 삭제할 수 없습니다.</p> : <>
        <p>삭제하면 로그인 정보, 저장한 영화, 작성한 평점·리뷰·신고가 영구적으로 지워지고 모든 기기에서 로그아웃됩니다. 되돌릴 수 없습니다.</p>
        <p>본인 확인을 위해 현재 비밀번호와 확인 문구를 입력해 주세요.</p>
        <DeleteAccountForm />
      </>}
    </section>
  </div></main>;
}
