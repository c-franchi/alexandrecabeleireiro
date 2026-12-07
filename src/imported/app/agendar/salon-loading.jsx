import '../mobile-flow.css';

export default function SalonLoading({ message, detail }) {
    return <div className="booking-pending" role="status" aria-live="polite">
        <svg viewBox="0 0 58 44" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="M42 5c-5 6-6 12-2 20m6-20c-5 7-5 14-1 20m5-19c-4 6-4 10-2 14" opacity=".7"/>
            <g className="snip-top"><circle cx="13" cy="30" r="5"/><path d="M18 28l11-5L48 11c1 4-1 7-4 9l-14 6"/></g>
            <g className="snip-bottom"><circle cx="13" cy="15" r="5"/><path d="M18 17l11 6 19 10c1-4-1-7-4-9l-14-4"/></g>
            <circle cx="29" cy="23" r="1.7" fill="currentColor" stroke="none"/>
            <g className="snip-clippings"><path d="M45 27l2 5m3-8 3 4m-10 2 1 5"/></g>
        </svg>
        <span><strong>{message}</strong>{detail && <small>{detail}</small>}</span>
    </div>;
}
