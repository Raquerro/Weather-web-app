// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// Biblioteka routingu (react-router 6) zapowiada w ostrzeżeniach zmiany w wersji 7.
// To nie jest błąd, więc wyciszamy tylko te ostrzeżenia, a wszystkie pozostałe zostają widoczne.
beforeEach(() => {
  const oryginalneOstrzezenie = console.warn;
  jest.spyOn(console, "warn").mockImplementation((komunikat, ...reszta) => {
    if (typeof komunikat === "string" && komunikat.includes("React Router Future Flag Warning")) return;
    oryginalneOstrzezenie(komunikat, ...reszta);
  });
});
