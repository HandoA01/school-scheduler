import React, { useEffect, useState } from 'react';
import { getAutoLaunch, setAutoLaunch } from '../lib/storage';
import PageTitle from '../components/PageTitle';
import ToggleSwitch from '../components/ToggleSwitch';

const SettingsPage: React.FC = () => {
  const [autoLaunch, setAutoLaunchState] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAutoLaunch().then(v => { setAutoLaunchState(v); setLoading(false); });
  }, []);

  const toggle = async (next: boolean) => {
    setAutoLaunchState(next);
    const applied = await setAutoLaunch(next);
    setAutoLaunchState(applied);
  };

  return (
    <div style={{ padding: '24px 28px', background: 'var(--bg)', minHeight: '100%' }}>
      <PageTitle title="설정" breadcrumb={['설정']} />

      <div style={{ background: '#fff', border: '1px solid #E7E7ED', borderRadius: 10, padding: '16px 18px', marginTop: 16, maxWidth: 520 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--text)' }}>PC 시작 시 자동 실행</div>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>컴퓨터를 켜면 이 프로그램이 자동으로 실행됩니다.</div>
          </div>
          <ToggleSwitch checked={autoLaunch} onChange={toggle} disabled={loading} />
        </div>
      </div>
    </div>
  );
};

export default SettingsPage;
