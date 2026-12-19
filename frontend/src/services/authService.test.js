/**
 * Testy jednostkowe serwisu uwierzytelniania (authService).
 *
 * Serwis przechowuje token dostępowy w zmiennej modułu (w pamięci przeglądarki),
 * dlatego przed każdym testem moduł jest ładowany od nowa. Połączenie z serwerem
 * jest zastępowane atrapą funkcji fetch - testy nie wymagają działającego backendu.
 */

const odpowiedz = (status, body) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
});

// Tworzy token w formacie JWT (nagłówek.ładunek.podpis); podpis nie jest tu weryfikowany.
const zrobToken = (payload) => {
  const kodowanie = (obj) => btoa(JSON.stringify(obj));
  return `${kodowanie({ alg: "HS256", typ: "JWT" })}.${kodowanie(payload)}.podpis`;
};

const za1h = () => Math.floor(Date.now() / 1000) + 3600;
const godzineTemu = () => Math.floor(Date.now() / 1000) - 3600;

let auth;

beforeEach(() => {
  jest.resetModules();
  global.fetch = jest.fn();
  auth = require("./authService");
});

describe("login", () => {
  test("zapisuje token dostępowy w pamięci po poprawnym logowaniu", async () => {
    global.fetch.mockResolvedValue(odpowiedz(200, { access_token: "token-123" }));

    await auth.login("jan@example.com", "haslo12345");

    expect(auth.getToken()).toBe("token-123");
  });

  test("wysyła dane logowania metodą POST wraz z ciasteczkami", async () => {
    global.fetch.mockResolvedValue(odpowiedz(200, { access_token: "t" }));

    await auth.login("jan@example.com", "haslo12345");

    const [url, opcje] = global.fetch.mock.calls[0];
    expect(url).toMatch(/\/auth\/login$/);
    expect(opcje.method).toBe("POST");
    expect(opcje.credentials).toBe("include");
    expect(JSON.parse(opcje.body)).toEqual({ email: "jan@example.com", password: "haslo12345" });
  });

  test("zwraca komunikat serwera, gdy dane są nieprawidłowe (401)", async () => {
    global.fetch.mockResolvedValue(odpowiedz(401, { detail: "Nieprawidłowe dane logowania" }));

    await expect(auth.login("jan@example.com", "zle")).rejects.toThrow("Nieprawidłowe dane logowania");
    expect(auth.getToken()).toBeNull();
  });

  test("zwraca komunikat o limicie prób, gdy serwer odpowie kodem 429", async () => {
    global.fetch.mockResolvedValue(odpowiedz(429, { detail: "Rate limit exceeded" }));

    await expect(auth.login("jan@example.com", "x")).rejects.toThrow("Zbyt wiele prób. Spróbuj ponownie za minutę.");
  });

  test("łączy komunikaty walidacji, gdy serwer zwróci listę błędów", async () => {
    global.fetch.mockResolvedValue(
      odpowiedz(422, { detail: [{ msg: "Value error, Hasło za krótkie" }, { msg: "Zły email" }] })
    );

    await expect(auth.login("a", "b")).rejects.toThrow("Hasło za krótkie, Zły email");
  });

  test("zwraca komunikat o braku połączenia, gdy serwer jest niedostępny", async () => {
    global.fetch.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(auth.login("jan@example.com", "haslo12345")).rejects.toThrow(
      "Brak połączenia z serwerem. Sprawdź połączenie internetowe."
    );
  });

  test("zwraca ogólny komunikat, gdy odpowiedź błędu nie jest poprawnym JSON-em", async () => {
    global.fetch.mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => {
        throw new Error("nie JSON");
      },
    });

    await expect(auth.login("jan@example.com", "haslo12345")).rejects.toThrow("Nieznany błąd serwera.");
  });
});

describe("register", () => {
  test("zwraca odpowiedź serwera po udanej rejestracji", async () => {
    global.fetch.mockResolvedValue(odpowiedz(201, { message: "Zarejestrowano pomyślnie" }));

    await expect(auth.register("jan@example.com", "haslo12345")).resolves.toEqual({
      message: "Zarejestrowano pomyślnie",
    });
  });

  test("zwraca komunikat serwera, gdy adres email jest już zajęty", async () => {
    global.fetch.mockResolvedValue(odpowiedz(400, { detail: "Email już zajęty" }));

    await expect(auth.register("jan@example.com", "haslo12345")).rejects.toThrow("Email już zajęty");
  });
});

describe("tryRefresh (ciche odnawianie sesji)", () => {
  test("zwraca true i zapisuje nowy token, gdy odnowienie się powiodło", async () => {
    global.fetch.mockResolvedValue(odpowiedz(200, { access_token: "nowy-token" }));

    await expect(auth.tryRefresh()).resolves.toBe(true);
    expect(auth.getToken()).toBe("nowy-token");
  });

  test("zwraca false, gdy sesja wygasła (401)", async () => {
    global.fetch.mockResolvedValue(odpowiedz(401, { detail: "Sesja wygasła" }));

    await expect(auth.tryRefresh()).resolves.toBe(false);
    expect(auth.getToken()).toBeNull();
  });

  test("zwraca false, gdy nie ma połączenia z serwerem", async () => {
    global.fetch.mockRejectedValue(new TypeError("Failed to fetch"));

    await expect(auth.tryRefresh()).resolves.toBe(false);
  });
});

describe("logout", () => {
  test("usuwa token z pamięci", async () => {
    global.fetch.mockResolvedValue(odpowiedz(200, { access_token: "token-123" }));
    await auth.login("jan@example.com", "haslo12345");
    expect(auth.getToken()).toBe("token-123");

    global.fetch.mockResolvedValue(odpowiedz(200, {}));
    await auth.logout();

    expect(auth.getToken()).toBeNull();
  });

  test("usuwa token lokalnie nawet wtedy, gdy serwer nie odpowiada", async () => {
    global.fetch.mockResolvedValue(odpowiedz(200, { access_token: "token-123" }));
    await auth.login("jan@example.com", "haslo12345");

    global.fetch.mockRejectedValue(new TypeError("Failed to fetch"));
    await auth.logout();

    expect(auth.getToken()).toBeNull();
  });
});

describe("getUser (odczyt danych z tokenu)", () => {
  test("zwraca null, gdy nie ma tokenu", () => {
    expect(auth.getUser(null)).toBeNull();
  });

  test("odczytuje rolę i identyfikator z ważnego tokenu", () => {
    const token = zrobToken({ sub: "7", email: "jan@example.com", role: "premium", exp: za1h() });

    const user = auth.getUser(token);

    expect(user.role).toBe("premium");
    expect(user.email).toBe("jan@example.com");
    expect(user.user_id).toBe("7");
  });

  test("zwraca null dla tokenu, którego czas ważności minął", () => {
    const token = zrobToken({ sub: "7", role: "user", exp: godzineTemu() });

    expect(auth.getUser(token)).toBeNull();
  });

  test("zwraca null dla uszkodzonego tokenu", () => {
    expect(auth.getUser("to-nie-jest-token")).toBeNull();
  });
});

describe("authFetch (żądania z tokenem)", () => {
  test("dołącza token do nagłówka Authorization", async () => {
    global.fetch.mockResolvedValueOnce(odpowiedz(200, { access_token: "token-abc" }));
    await auth.login("jan@example.com", "haslo12345");
    global.fetch.mockResolvedValueOnce(odpowiedz(200, { ok: true }));

    await auth.authFetch("/weather");

    const [, opcje] = global.fetch.mock.calls[1];
    expect(opcje.headers.Authorization).toBe("Bearer token-abc");
  });

  test("po odpowiedzi 401 odnawia token i ponawia żądanie", async () => {
    global.fetch
      .mockResolvedValueOnce(odpowiedz(200, { access_token: "stary" })) // logowanie
      .mockResolvedValueOnce(odpowiedz(401, {})) // żądanie z wygasłym tokenem
      .mockResolvedValueOnce(odpowiedz(200, { access_token: "nowy" })) // odnowienie
      .mockResolvedValueOnce(odpowiedz(200, { dane: "pogoda" })); // ponowione żądanie
    await auth.login("jan@example.com", "haslo12345");

    const wynik = await auth.authFetch("/weather");

    expect(wynik.status).toBe(200);
    const [, opcjePonowienia] = global.fetch.mock.calls[3];
    expect(opcjePonowienia.headers.Authorization).toBe("Bearer nowy");
  });

  test("gdy odnowienie się nie uda, czyści token i przekierowuje na stronę logowania", async () => {
    const poprzedniaLokalizacja = window.location;
    delete window.location;
    window.location = { href: "" };

    global.fetch
      .mockResolvedValueOnce(odpowiedz(200, { access_token: "stary" })) // logowanie
      .mockResolvedValueOnce(odpowiedz(401, {})) // żądanie
      .mockResolvedValueOnce(odpowiedz(401, {})); // odnowienie nieudane
    await auth.login("jan@example.com", "haslo12345");

    await auth.authFetch("/weather");

    expect(auth.getToken()).toBeNull();
    expect(window.location.href).toBe("/login?reason=session_expired");

    window.location = poprzedniaLokalizacja;
  });
});
