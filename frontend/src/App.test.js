/**
 * Testy jednostkowe głównego komponentu aplikacji (App) - reguły przekierowań
 * zależne od stanu zalogowania i roli użytkownika.
 *
 * Strony są zastąpione prostymi atrapami. Strona z mapą (WeatherPage) musi być
 * zastąpiona z konieczności: biblioteka react-leaflet w wersji 5 jest zapisana
 * w nowszym formacie modułów (ESM), którego narzędzie testowe używane przez
 * react-scripts 5 nie potrafi wczytać.
 */
import { render, screen } from "@testing-library/react";
import App from "./App";
import { useAuth } from "./hooks/useAuth";

jest.mock("./hooks/useAuth");
jest.mock("./pages/LoginPage", () => () => "Atrapa: strona logowania");
jest.mock("./pages/RegisterPage", () => () => "Atrapa: strona rejestracji");
jest.mock("./pages/WeatherPage", () => () => "Atrapa: strona pogody");
jest.mock("./pages/AdminPage", () => () => "Atrapa: panel administratora");
jest.mock("./pages/SettingsPage", () => () => "Atrapa: ustawienia konta");

const ustawStan = ({ user = null, loading = false } = {}) =>
  useAuth.mockReturnValue({
    user,
    loading,
    login: jest.fn(),
    register: jest.fn(),
    logout: jest.fn(),
  });

const otworz = (sciezka) => {
  window.history.pushState({}, "", sciezka);
  return render(<App />);
};

const zwyklyUzytkownik = { user_id: "2", email: "user@example.com", role: "user" };
const administrator = { user_id: "1", email: "admin@example.com", role: "admin" };

describe("Ładowanie sesji", () => {
  test("do czasu sprawdzenia sesji wyświetla informację o ładowaniu", () => {
    ustawStan({ loading: true });

    otworz("/");

    expect(screen.getByText("Ładowanie...")).toBeInTheDocument();
    expect(screen.queryByText("Atrapa: strona pogody")).not.toBeInTheDocument();
  });
});

describe("Użytkownik niezalogowany", () => {
  test("zostaje przekierowany na stronę logowania z adresu głównego", () => {
    ustawStan();

    otworz("/");

    expect(screen.getByText("Atrapa: strona logowania")).toBeInTheDocument();
  });

  test("nie wejdzie do panelu administratora", () => {
    ustawStan();

    otworz("/admin");

    expect(screen.getByText("Atrapa: strona logowania")).toBeInTheDocument();
    expect(screen.queryByText("Atrapa: panel administratora")).not.toBeInTheDocument();
  });

  test("nie wejdzie do ustawień konta", () => {
    ustawStan();

    otworz("/settings");

    expect(screen.getByText("Atrapa: strona logowania")).toBeInTheDocument();
  });

  test("może otworzyć stronę rejestracji", () => {
    ustawStan();

    otworz("/register");

    expect(screen.getByText("Atrapa: strona rejestracji")).toBeInTheDocument();
  });
});

describe("Użytkownik zalogowany ze zwykłą rolą", () => {
  test("widzi stronę z pogodą", () => {
    ustawStan({ user: zwyklyUzytkownik });

    otworz("/");

    expect(screen.getByText("Atrapa: strona pogody")).toBeInTheDocument();
  });

  test("widzi ustawienia konta", () => {
    ustawStan({ user: zwyklyUzytkownik });

    otworz("/settings");

    expect(screen.getByText("Atrapa: ustawienia konta")).toBeInTheDocument();
  });

  test("zostaje przekierowany ze strony administratora na stronę główną", () => {
    ustawStan({ user: zwyklyUzytkownik });

    otworz("/admin");

    expect(screen.queryByText("Atrapa: panel administratora")).not.toBeInTheDocument();
    expect(screen.getByText("Atrapa: strona pogody")).toBeInTheDocument();
  });
});

describe("Administrator", () => {
  test("ma dostęp do panelu administratora", () => {
    ustawStan({ user: administrator });

    otworz("/admin");

    expect(screen.getByText("Atrapa: panel administratora")).toBeInTheDocument();
  });
});
