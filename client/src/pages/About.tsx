import { Link, useNavigate } from 'react-router-dom';
import Logo from '../components/Logo';
import { session } from '../api';

/** Project info page: purpose, how it is used, author. */
export default function About() {
  const nav = useNavigate(); const s = session.get();
  return (
    <div className="page notebook">
      <header className="top">
        <Link to="/" className="logo-link"><Logo /></Link><span className="sp" />
        {s ? <button className="btn ghost" onClick={() => nav(-1)}>Назад</button> : <Link to="/" className="btn primary">Увійти</Link>}
      </header>
      <main className="about">
        <h1>Про проєкт</h1>
        <p className="about-lead">
          КодоПригода — вебзастосунок, у якому учні вчаться складати алгоритми, керуючи роботом на клітинковому полі.
          Щоб пройти рівень, треба скласти програму: дійти до прапорця, зібрати кристали, оминути стіни.
        </p>

        <section>
          <h2>Для чого створено</h2>
          <p>
            Учні часто розуміють алгоритм, який пояснює вчитель, але не можуть самостійно скласти свій.
            Застосунок дає змогу відпрацьовувати це вміння в ігровій формі: від простих послідовностей команд
            до циклів, умов, змінних і функцій. Ігрові елементи — зірки за коротший розв’язок, бали й досягнення —
            підтримують інтерес і заохочують шукати кращий розв’язок, а не лише правильний.
          </p>
        </section>

        <section>
          <h2>Як використовується</h2>
          <dl className="about-list">
            <dt>На уроках інформатики</dt>
            <dd>для повторення, пояснення нової теми в покроковому режимі, практичної та диференційованої роботи, домашніх завдань.</dd>
            <dt>Для 5–12 класів</dt>
            <dd>у 5–10 класах програму складають з блоків (у 8–10 класах поруч показано код Python), в 11–12 класах пишуть текстовий код Python.</dd>
            <dt>Учителем</dt>
            <dd>створює класи, видає учням код для входу, бачить прогрес кожного учня, типові помилки і відкриває рівні старших класів.</dd>
          </dl>
        </section>

        <p className="about-author">Автор: Загородник Олександр Вадимович</p>
      </main>
    </div>
  );
}
