import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Discis Error caught by boundary:", error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    try {
      localStorage.removeItem("discis_active_game");
    } catch (e) {
      // ignore
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: '30px 20px',
          textAlign: 'center',
          color: '#fdf6f2',
          background: '#120c09',
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'sans-serif'
        }}>
          <h2 style={{ color: '#ff6b00', marginBottom: '12px' }}>Jokin meni pieleen / Something went wrong</h2>
          <p style={{ color: '#a68f84', maxWidth: '400px', marginBottom: '24px', fontSize: '0.9rem' }}>
            {this.state.error ? this.state.error.toString() : "Tuntematon virhe sovelluksessa."}
          </p>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              onClick={this.handleReload}
              style={{
                padding: '12px 20px',
                background: '#ff6b00',
                color: '#fff',
                border: 'none',
                borderRadius: '8px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              Lataa sivu uudelleen
            </button>
            <button
              onClick={this.handleReset}
              style={{
                padding: '12px 20px',
                background: '#241914',
                color: '#fdf6f2',
                border: '1px solid #38271f',
                borderRadius: '8px',
                fontWeight: 'bold',
                cursor: 'pointer'
              }}
            >
              Nollaa aktiivinen peli
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
