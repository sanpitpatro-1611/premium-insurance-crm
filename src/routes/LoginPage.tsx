import { useState } from 'react';

export default function LoginPage() {
  const [message] = useState('The login system has been removed. Use the dashboard directly.');

  return (
    <div className="page-shell login-shell">
      <div className="login-panel">
        <div className="brand-bar">
          <div>
            <h1>Premium CRM</h1>
            <p>{message}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
