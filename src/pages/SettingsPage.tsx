import React, { useEffect, useState } from 'react';
import { getAutoLaunch, setAutoLaunch } from '../lib/storage';
import { getAutoLogin, setAutoLogin, applyAutoLoginPersistence } from '../lib/autoLogin';
import { auth, db } from '../firebase';
import { doc, updateDoc } from 'firebase/firestore';
import {
  startHandover, cancelHandover, getMyPendingHandover,
  listClaimableHandovers, claimHandover, type HandoverRecord, type HandoverReason,
} from '../lib/handover';
import { normalizeSchool } from '../lib/normalize';
import PageTitle from '../components/PageTitle';
import ToggleSwitch from '../components/ToggleSwitch';
import ActionButton from '../components/ActionButton';
import type { UserProfile } from '../types';

interface Props {
  profile: UserProfile;
  onProfileUpdate: (profile: UserProfile) => void;
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '9px 12px', border: '1px solid #E7E7ED', borderRadius: 8,
  fontSize: 14, color: 'var(--text)', fontFamily: 'inherit', boxSizing: 'border-box',
};
const labelStyle: React.CSSProperties = { fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 6, display: 'block' };

const SettingsPage: React.FC<Props> = ({ profile, onProfileUpdate }) => {
  const [autoLaunch, setAutoLaunchState] = useState(false);
  const [loading, setLoading] = useState(true);
  const [autoLogin, setAutoLoginState] = useState(getAutoLogin);

  const [name, setName]     = useState(profile.name ?? '');
  const [region, setRegion] = useState(profile.region ?? '');
  const [school, setSchool] = useState(profile.school ?? '');
  const [email, setEmail]   = useState(profile.email ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved]   = useState(false);

  const [myHandover, setMyHandover]         = useState<HandoverRecord | null>(null);
  const [claimable, setClaimable]           = useState<HandoverRecord[]>([]);
  const [handoverLoading, setHandoverLoading] = useState(true);
  const [handoverBusy, setHandoverBusy]     = useState(false);

  const [showHandoverForm, setShowHandoverForm] = useState(false);
  const [reason, setReason]             = useState<HandoverReason | ''>('');
  const [successorName, setSuccessorName] = useState('');
  const [formError, setFormError]       = useState('');

  useEffect(() => {
    getAutoLaunch().then(v => { setAutoLaunchState(v); setLoading(false); });
  }, []);

  // 지금 로그인된 세션에도 바로 반영된다. 끄면 앱을 닫는 순간 로그인이 풀린다.
  const toggleAutoLogin = async (next: boolean) => {
    setAutoLoginState(next);
    setAutoLogin(next);
    try { await applyAutoLoginPersistence(next); }
    catch { /* 지속성 전환 실패해도 저장된 선택값은 다음 로그인에 적용된다 */ }
  };

  const loadHandoverState = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setHandoverLoading(true);
    const [mine, list] = await Promise.all([
      getMyPendingHandover(uid),
      listClaimableHandovers(normalizeSchool(profile.school)),
    ]);
    setMyHandover(mine);
    setClaimable(list.filter(h => h.fromUid !== uid));
    setHandoverLoading(false);
  };

  useEffect(() => { loadHandoverState(); }, [profile.school]);

  const handleSubmitHandover = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    if (!reason) { setFormError('상태(퇴사/인사이동)를 선택해주세요.'); return; }
    setFormError('');
    setHandoverBusy(true);
    await startHandover(uid, profile.name, normalizeSchool(profile.school), profile.id, reason, successorName.trim() || undefined);
    setShowHandoverForm(false);
    setReason('');
    setSuccessorName('');
    await loadHandoverState();
    setHandoverBusy(false);
  };

  const handleCancelHandover = async () => {
    if (!myHandover) return;
    if (!confirm('인수인계를 취소하고 내 데이터를 다시 보이게 할까요?')) return;
    setHandoverBusy(true);
    await cancelHandover(myHandover.id);
    await loadHandoverState();
    setHandoverBusy(false);
  };

  const handleClaim = async (h: HandoverRecord) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    if (!confirm(`${h.fromName} 선생님의 데이터를 인수받으시겠어요?\n관리자 승인 후 자동으로 반영됩니다.`)) return;
    setHandoverBusy(true);
    await claimHandover(h.id, uid, profile.name);
    await loadHandoverState();
    setHandoverBusy(false);
  };

  const toggle = async (next: boolean) => {
    setAutoLaunchState(next);
    const applied = await setAutoLaunch(next);
    setAutoLaunchState(applied);
  };

  const handleSaveProfile = async () => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    setSaving(true);
    setSaved(false);
    const updates = { name, region, school: normalizeSchool(school), email };
    await updateDoc(doc(db, 'users', uid), updates);
    onProfileUpdate({ ...profile, ...updates });
    setSaving(false);
    setSaved(true);
  };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="설정" breadcrumb={['설정']} />

      <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '16px 18px', marginTop: 16, maxWidth: 520 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', marginBottom: 14 }}>개인정보 변경</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label style={labelStyle}>이름</label>
            <input style={inputStyle} value={name} onChange={e => { setName(e.target.value); setSaved(false); }} />
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label style={labelStyle}>지역</label>
              <input style={inputStyle} value={region} onChange={e => { setRegion(e.target.value); setSaved(false); }} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <label style={labelStyle}>학교명</label>
              <input style={inputStyle} value={school} onChange={e => { setSchool(e.target.value); setSaved(false); }} />
            </div>
          </div>
          <div>
            <label style={labelStyle}>이메일</label>
            <input style={inputStyle} type="email" value={email} onChange={e => { setEmail(e.target.value); setSaved(false); }} />
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 16 }}>
          <ActionButton variant="primary" onClick={handleSaveProfile} disabled={saving}>
            {saving ? '저장 중...' : '저장'}
          </ActionButton>
          {saved && <span style={{ fontSize: 13, color: '#22c55e', fontWeight: 600 }}>저장되었습니다</span>}
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '16px 18px', marginTop: 16, maxWidth: 520 }}>
        <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>인수인계</div>
        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 14 }}>같은 컴퓨터를 다음 담당자에게 넘길 때, 내가 입력한 데이터를 관리자 승인을 거쳐 이관합니다.</div>

        {handoverLoading ? (
          <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>불러오는 중...</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              {myHandover ? (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#F8F9FB', border: '1px solid #E7E7ED', borderRadius: 8, padding: '10px 12px' }}>
                  <span style={{ fontSize: 13, color: 'var(--text)' }}>인수인계 대기 중 — 아직 아무도 받지 않았어요.</span>
                  <ActionButton variant="warning" onClick={handleCancelHandover} disabled={handoverBusy}>취소</ActionButton>
                </div>
              ) : showHandoverForm ? (
                <div style={{ background: '#F8F9FB', border: '1px solid #E7E7ED', borderRadius: 8, padding: '12px' }}>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginBottom: 12 }}>
                    제출하면 내가 입력한 모든 데이터(학생/상담/프로그램/일정 등)가 즉시 화면에서 숨겨집니다. 받는 사람이 "인수인계 받기"를 누르고 관리자가 승인해야 다시 보이게 됩니다.
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div>
                      <label style={labelStyle}>상태</label>
                      <div style={{ display: 'flex', gap: 8 }}>
                        {(['퇴사', '인사이동'] as HandoverReason[]).map(r => (
                          <ActionButton key={r} variant={reason === r ? 'primary' : 'secondary'} onClick={() => { setReason(r); setFormError(''); }}>
                            {r}
                          </ActionButton>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label style={labelStyle}>후임자 이름 (선택)</label>
                      <input style={inputStyle} value={successorName} onChange={e => setSuccessorName(e.target.value)} placeholder="아직 모르면 비워두세요" />
                    </div>
                    {formError && <div style={{ fontSize: 13, color: '#ef4444' }}>{formError}</div>}
                    <div style={{ display: 'flex', gap: 8 }}>
                      <ActionButton variant="primary" onClick={handleSubmitHandover} disabled={handoverBusy}>요청 제출</ActionButton>
                      <ActionButton variant="secondary" onClick={() => { setShowHandoverForm(false); setReason(''); setSuccessorName(''); setFormError(''); }} disabled={handoverBusy}>취소</ActionButton>
                    </div>
                  </div>
                </div>
              ) : (
                <ActionButton variant="primary" onClick={() => setShowHandoverForm(true)} disabled={handoverBusy}>인수인계</ActionButton>
              )}
            </div>

            <div>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text)', marginBottom: 8 }}>받을 수 있는 인수인계</div>
              {claimable.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {claimable.map(h => (
                    <div key={h.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: '#F8F9FB', border: '1px solid #E7E7ED', borderRadius: 8, padding: '10px 12px' }}>
                      <span style={{ fontSize: 13, color: 'var(--text)' }}>{h.fromName} 선생님으로부터 ({h.reason})</span>
                      <ActionButton variant="primary" onClick={() => handleClaim(h)} disabled={handoverBusy}>인수인계 받기</ActionButton>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>같은 학교({profile.school})에서 대기 중인 인수인계가 없습니다.</div>
              )}
            </div>
          </div>
        )}
      </div>

      <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '16px 18px', marginTop: 16, maxWidth: 520 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>PC 시작 시 자동 실행</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>컴퓨터를 켜면 이 프로그램이 자동으로 실행됩니다.</div>
          </div>
          <ToggleSwitch checked={autoLaunch} onChange={toggle} disabled={loading} />
        </div>
      </div>

      <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '16px 18px', marginTop: 16, maxWidth: 520 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>자동로그인</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>
              끄면 프로그램을 종료할 때 로그인이 풀려, 다음 실행 시 다시 로그인해야 합니다.
            </div>
          </div>
          <ToggleSwitch checked={autoLogin} onChange={toggleAutoLogin} />
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
