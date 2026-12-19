/**
 * Testy jednostkowe strony logowania.
 * Funkcja logowania jest atrapą, więc testy sprawdzają wyłącznie zachowanie interfejsu:
 * walidację formularza, wyświetlanie błędów i przejście na stronę główną po sukcesie.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import LoginPage from "./LoginPage";

const renderujStrone = (login, adres = "/login") =>
  render(
    <MemoryRouter initialEntries={[adres]}>
      <Routes>
        <Route path="/login" element={<LoginPage login={login} />} />
        <Route path="/" element={<div>Strona główna</div>} />
        <Route path="/register" element={<div>Strona rejestracji</div>} />
      </Routes>
    </MemoryRouter>
  );

const wypelnij = (email, haslo) => {
  if (email) userEvent.type(screen.getByPlaceholderText("Email"), email);
  if (haslo) userEvent.type(screen.getByPlaceholderText("Hasło"), haslo);
};

const kliknijZaloguj = () => userEvent.click(screen.getByRole("button", { name: "Zaloguj się" }));

describe("Strona logowania", () => {
  test("wyświetla formularz z polami email, hasło i przyciskiem", () => {
    renderujStrone(jest.fn());

    expect(screen.getByRole("heading", { name: "Logowanie" })).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Email")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Hasło")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zaloguj się" })).toBeInTheDocument();
  });

  test("nie wywołuje logowania i pokazuje błąd, gdy pola są puste", () => {
    const login = jest.fn();
    renderujStrone(login);

    kliknijZaloguj();

    expect(screen.getByText("Wypełnij wszystkie pola.")).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  test("nie wywołuje logowania i pokazuje błąd, gdy adres email jest niepoprawny", () => {
    const login = jest.fn();
    renderujStrone(login);

    wypelnij("to-nie-jest-email", "haslo12345");
    kliknijZaloguj();

    expect(screen.getByText("Podaj prawidłowy adres email.")).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  test("przekazuje wpisane dane do funkcji logowania i przechodzi na stronę główną", async () => {
    const login = jest.fn().mockResolvedValue(undefined);
    renderujStrone(login);

    wypelnij("jan@example.com", "haslo12345");
    kliknijZaloguj();

    await waitFor(() => expect(screen.getByText("Strona główna")).toBeInTheDocument());
    expect(login).toHaveBeenCalledWith("jan@example.com", "haslo12345");
  });

  test("wyświetla komunikat błędu zwrócony przez serwer i zostaje na stronie logowania", async () => {
    const login = jest.fn().mockRejectedValue(new Error("Nieprawidłowe dane logowania"));
    renderujStrone(login);

    wypelnij("jan@example.com", "zlehaslo123");
    kliknijZaloguj();

    expect(await screen.findByText("Nieprawidłowe dane logowania")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Logowanie" })).toBeInTheDocument();
  });

  test("pokazuje informację o wygaśnięciu sesji, gdy adres zawiera odpowiedni powód", () => {
    renderujStrone(jest.fn(), "/login?reason=session_expired");

    expect(screen.getByText("Twoja sesja wygasła. Zaloguj się ponownie.")).toBeInTheDocument();
  });

  test("pokazuje informację o zmianie hasła, gdy adres zawiera odpowiedni powód", () => {
    renderujStrone(jest.fn(), "/login?reason=password_changed");

    expect(
      screen.getByText("Hasło zostało zmienione. Zaloguj się używając nowego hasła.")
    ).toBeInTheDocument();
  });

  test("zawiera odnośnik do strony rejestracji", () => {
    renderujStrone(jest.fn());

    userEvent.click(screen.getByRole("link", { name: "Zarejestruj się" }));

    expect(screen.getByText("Strona rejestracji")).toBeInTheDocument();
  });
});
