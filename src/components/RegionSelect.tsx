import React from 'react';
import { KOREA_REGIONS } from '../constants/regions';

interface Props {
  province: string;
  city: string;
  onChange: (province: string, city: string) => void;
  selectStyle: React.CSSProperties;
}

// 회원가입/설정 화면 공용: 도 선택 → 그 도 산하 시/군/구 선택하는 2단 select
const RegionSelect: React.FC<Props> = ({ province, city, onChange, selectStyle }) => {
  const cities = KOREA_REGIONS.find(r => r.province === province)?.cities ?? [];

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <select
        value={province}
        onChange={e => {
          const nextProvince = e.target.value;
          const nextCities = KOREA_REGIONS.find(r => r.province === nextProvince)?.cities ?? [];
          // 도를 바꾸면 이전 도의 시/군/구 값이 남아있지 않도록 첫 항목으로 초기화
          onChange(nextProvince, nextCities[0] ?? '');
        }}
        style={{ ...selectStyle, flex: 1 }}
      >
        <option value="">도 선택</option>
        {KOREA_REGIONS.map(r => (
          <option key={r.province} value={r.province}>{r.province}</option>
        ))}
      </select>
      <select
        value={city}
        onChange={e => onChange(province, e.target.value)}
        disabled={!province}
        style={{ ...selectStyle, flex: 1 }}
      >
        <option value="">시/군/구 선택</option>
        {cities.map(c => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
    </div>
  );
};

export default RegionSelect;
