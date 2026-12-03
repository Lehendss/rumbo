import { choose, expect, login, test } from "./helpers";

test("registers a trip with its cargo and closes it from the drawer", async ({ page, fleet }) => {
  const { vehicle, driver } = await fleet.vehicleWithDriver();
  await login(page, "fleet");
  await page.goto("/viajes");

  await page.getByRole("button", { name: "Registrar salida" }).click();
  const dialog = page.getByRole("dialog", { name: "Registrar salida" });
  await choose(page, "Vehículo", `${vehicle.plate} · ${vehicle.model}`);
  // El conductor es el asignado; los km de salida, el odómetro.
  await expect(dialog.getByLabel("Conductor")).toHaveValue(driver.full_name);
  await expect(dialog.getByLabel("Km de salida")).toHaveValue("10000");
  await choose(page, "Destino", "Loja");
  await dialog.getByLabel("Cliente").fill("Panelera Catamayo");
  await dialog.getByLabel("Carga").fill("Panela");
  await dialog.getByLabel("Peso (kg)").fill("1600");
  await dialog.getByRole("button", { name: "Registrar salida" }).click();

  // Al registrarla, se abre su panel.
  const drawer = page.getByRole("dialog", { name: "Cuenca → Loja" });
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText(driver.full_name);
  await expect(drawer).toContainText("Panelera Catamayo");
  await expect(drawer).toContainText("Panela · 1,6 t");
  await expect(drawer).toContainText("En ruta");
  await drawer.getByLabel("Km de llegada").fill("10210");
  await drawer.getByRole("button", { name: "Cerrar viaje" }).click();
  await expect(drawer).toContainText("Llegó");
  await expect(drawer).toContainText("210 km en");
  await drawer.getByRole("button", { name: "Cerrar panel" }).click();
  await expect(drawer).toHaveCount(0);

  // En la lista, por cliente.
  await page.getByRole("searchbox", { name: "Buscar viaje" }).fill("Panelera Catamayo");
  await expect(page.getByRole("row", { name: new RegExp(vehicle.plate) })).toContainText("210 km");

  await page.goto(`/vehiculos/${vehicle.id}/viajes`);
  const row = page.getByRole("row", { name: /Cuenca → Loja/ });
  await expect(row).toBeVisible();
  await expect(row).toContainText("210 km");
  await expect(row).toContainText(driver.full_name);
  await expect(row).not.toContainText("En ruta");
});

test("the trips list sorts by its headers", async ({ page }) => {
  await login(page, "fleet");
  await page.goto("/viajes?periodo=todo");

  await page.getByRole("button", { name: "Peso" }).click();
  await expect(page).toHaveURL(/orden=peso/);
  await expect(page.getByRole("columnheader", { name: "Peso" })).toHaveAttribute("aria-sort", "ascending");
  await page.getByRole("button", { name: "Peso" }).click();
  await expect(page.getByRole("columnheader", { name: "Peso" })).toHaveAttribute("aria-sort", "descending");
  await page.getByRole("button", { name: "Peso" }).click();
  // El tercero vuelve al de siempre: por salida, lo más nuevo arriba.
  await expect(page).not.toHaveURL(/orden=/);
  await expect(page.getByRole("columnheader", { name: "Salida" })).toHaveAttribute("aria-sort", "descending");
});
