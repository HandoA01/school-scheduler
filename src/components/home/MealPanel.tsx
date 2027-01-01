import React, { useEffect, useState } from 'react';
import { loadMeals, type Meal } from '../../lib/schoolFeed';
import type { SchoolLink } from '../../types';

const formatDate = (date: string) => {
  const [, m, d] = date.split('-').map(Number);
  return `${m}월 ${d}일`;
};

export const MealPanel: React.FC<{ link: SchoolLink | null; date: string }> = ({ link, date }) => {
  const [meals, setMeals] = useState<Meal[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    if (!link) return;
    let alive = true;
    setMeals(null); setError(false);
    loadMeals(link, date)
      .then(m => alive && setMeals(m))
      .catch(() => alive && setError(true));
    return () => { alive = false; };
  }, [link?.atptCode, link?.schoolCode, date]);

  const body = () => {
    if (!link) return <p className="no-schedule">학교가 연결되면 급식이 보입니다</p>;
    if (error) return <p className="no-schedule">급식을 불러오지 못했습니다</p>;
    if (!meals) return <p className="no-schedule">불러오는 중…</p>;
    if (meals.length === 0) return <p className="no-schedule">급식이 없는 날입니다</p>;
    return (
      <div className="meal-list">
        {meals.map(m => (
          <div key={m.name} className="meal">
            <div className="meal-head"><span className="panel-label">{m.name}</span><span className="board-date">{m.kcal}</span></div>
            <p className="meal-dishes">{m.dishes.join(', ')}</p>
          </div>
        ))}
      </div>
    );
  };

  return (
    <section className="side-card">
      <div className="side-card-header"><h3>{formatDate(date)} 급식</h3></div>
      {body()}
    </section>
  );
};
