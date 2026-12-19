/**
 * Testy jednostkowe strony rejestracji.
 * Sprawdzają walidację danych po stronie interfejsu (adres email, długość hasła)
 * oraz wskaźnik siły hasła.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import RegisterPage from "./RegisterPage";

const renderujStrone = (register) =>
  render(
    <MemoryRouter initialEntries={["/register"]}>
      <Routes>
        <Route path="/register" element={<RegisterPage register={register} />} />
        <Route path="/" element={<div>Strona główna</div>} />
        <Route path="/login" element={<div>Strona logowania</div>} />
      </Routes>
    </MemoryRouter>
  );

const wypelnij = (email, haslo) => {
  if (email) userEvent.type(screen.getByPlaceholderText("Email"), email);
  if (haslo) userEvent.type(screen.getByPlaceholderText("Hasło (min. 8 znaków)"), haslo);
};

const kliknijRejestracje = () => userEvent.click(screen.getByRole("button", { name: "Zarejestruj się" }));

describe("Strona rejestracji - walidacja", () => {
  test("pokazuje błąd, gdy pola są puste", () => {
    const register = jest.fn();
    renderujStrone(register);

    kliknijRejestracje();

    expect(screen.getByText("Wypełnij wszystkie pola.")).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  test("pokazuje błąd, gdy adres email jest niepoprawny", () => {
    const register = jest.fn();
    renderujStrone(register);

    wypelnij("bledny-email", "haslo12345");
    kliknijRejestracje();

    expect(screen.getByText("Podaj prawidłowy adres email.")).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  test("odrzuca hasło krótsze niż 8 znaków", () => {
    const register = jest.fn();
    renderujStrone(register);

    wypelnij("jan@example.com", "krotkie");
    kliknijRejestracje();

    expect(screen.getByText("Hasło musi mieć co najmniej 8 znaków.")).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });

  test("odrzuca hasło dłuższe niż 72 znaki", () => {
    const register = jest.fn();
    renderujStrone(register);

    // userEvent.type wpisywałby znak po znaku, więc używamy wklejenia całości naraz
    userEvent.type(screen.getByPlaceholderText("Email"), "jan@example.com");
    userEvent.paste(screen.getByPlaceholderText("Hasło (min. 8 znaków)"), "a".repeat(73));
    kliknijRejestracje();

    expect(screen.getByText("Hasło nie może być dłuższe niż 72 znaki.")).toBeInTheDocument();
    expect(register).not.toHaveBeenCalled();
  });
});

describe("Strona rejestracji - przebieg rejestracji", () => {
  test("przekazuje dane do funkcji rejestracji i przechodzi na stronę główną", async () => {
    const register = jest.fn().mockResolvedValue(undefined);
    renderujStrone(register);

    wypelnij("jan@example.com", "haslo12345");
    kliknijRejestracje();

    await waitFor(() => expect(screen.getByText("Strona główna")).toBeInTheDocument());
    expect(register).toHaveBeenCalledWith("jan@example.com", "haslo12345");
  });

  test("wyświetla komunikat serwera, gdy rejestracja się nie powiedzie", async () => {
    const register = jest.fn().mockRejectedValue(new Error("Email już zajęty"));
    renderujStrone(register);

    wypelnij("jan@example.com", "haslo12345");
    kliknijRejestracje();

    expect(await screen.findByText("Email już zajęty")).toBeInTheDocument();
  });
});

describe("Strona rejestracji - wskaźnik siły hasła", () => {
  test("nie wyświetla wskaźnika, gdy pole hasła jest puste", () => {
    renderujStrone(jest.fn());

    expect(screen.queryByText(/Za krótkie|Słabe|Dobre|Silne/)).not.toBeInTheDocument();
  });

  // Progi długości zgodne z kodem: <8 za krótkie, 8-11 słabe, 12-15 dobre, 16 i więcej silne
  test.each([
    [7, "Za krótkie (min. 8 znaków)"],
    [8, "Słabe"],
    [11, "Słabe"],
    [12, "Dobre"],
    [15, "Dobre"],
    [16, "Silne"],
  ])("hasło o długości %i znaków ma ocenę: %s", (dlugosc, etykieta) => {
    renderujStrone(jest.fn());

    userEvent.paste(screen.getByPlaceholderText("Hasło (min. 8 znaków)"), "a".repeat(dlugosc));

    expect(screen.getByText(etykieta)).toBeInTheDocument();
  });
});
