/**
 * Testy jednostkowe hooka useAuth (stan zalogowanego użytkownika).
 * Funkcje serwisu uwierzytelniania są zastąpione atrapami.
 */
import { renderHook, act, waitFor } from "@testing-library/react";
import { useAuth } from "./useAuth";
import * as authService from "../services/authService";

jest.mock("../services/authService");

const uzytkownik = { user_id: "5", email: "jan@example.com", role: "user" };

describe("useAuth", () => {
  test("na starcie próbuje odnowić sesję i ustawia użytkownika, gdy się to uda", async () => {
    authService.tryRefresh.mockResolvedValue(true);
    authService.getUser.mockReturnValue(uzytkownik);

    const { result } = renderHook(() => useAuth());

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toEqual(uzytkownik);
  });

  test("zostawia użytkownika niezalogowanego, gdy odnowienie sesji się nie uda", async () => {
    authService.tryRefresh.mockResolvedValue(false);

    const { result } = renderHook(() => useAuth());

    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.user).toBeNull();
  });

  test("po zalogowaniu ustawia użytkownika odczytanego z tokenu", async () => {
    authService.tryRefresh.mockResolvedValue(false);
    authService.login.mockResolvedValue({ access_token: "token-1" });
    authService.getUser.mockReturnValue(uzytkownik);
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.login("jan@example.com", "haslo12345");
    });

    expect(authService.login).toHaveBeenCalledWith("jan@example.com", "haslo12345");
    expect(authService.getUser).toHaveBeenCalledWith("token-1");
    expect(result.current.user).toEqual(uzytkownik);
  });

  test("rejestracja kończy się automatycznym zalogowaniem", async () => {
    authService.tryRefresh.mockResolvedValue(false);
    authService.register.mockResolvedValue({});
    authService.login.mockResolvedValue({ access_token: "token-2" });
    authService.getUser.mockReturnValue(uzytkownik);
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.loading).toBe(false));

    await act(async () => {
      await result.current.register("jan@example.com", "haslo12345");
    });

    expect(authService.register).toHaveBeenCalledWith("jan@example.com", "haslo12345");
    expect(authService.login).toHaveBeenCalledWith("jan@example.com", "haslo12345");
    expect(result.current.user).toEqual(uzytkownik);
  });

  test("po wylogowaniu usuwa użytkownika ze stanu", async () => {
    authService.tryRefresh.mockResolvedValue(true);
    authService.getUser.mockReturnValue(uzytkownik);
    authService.logout.mockResolvedValue(undefined);
    const { result } = renderHook(() => useAuth());
    await waitFor(() => expect(result.current.user).toEqual(uzytkownik));

    await act(async () => {
      await result.current.logout();
    });

    expect(authService.logout).toHaveBeenCalled();
    expect(result.current.user).toBeNull();
  });
});
