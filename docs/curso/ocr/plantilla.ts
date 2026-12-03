// Un llenador de plantillas mínimo, para no agregar dependencias:
//   {{campo}}               el valor, escapado para HTML
//   {{#lista}}…{{/lista}}   se repite por cada elemento de la lista, con sus campos
//   {{#campo}}…{{/campo}}   si el campo no es una lista, aparece solo si tiene valor

type Vista = Record<string, unknown>;

const escapar = (texto: string) =>
  texto.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

export function llenar(plantilla: string, vista: Vista): string {
  const conSecciones = plantilla.replace(
    /\{\{#(\w+)\}\}([\s\S]*?)\{\{\/\1\}\}/g,
    (_, nombre: string, dentro: string) => {
      const valor = vista[nombre];
      if (Array.isArray(valor)) return valor.map((item: Vista) => llenar(dentro, { ...vista, ...item })).join("");
      return valor ? llenar(dentro, vista) : "";
    },
  );
  return conSecciones.replace(/\{\{(\w+)\}\}/g, (_, nombre: string) => {
    const valor = vista[nombre];
    if (valor === undefined || valor === null) throw new Error(`La plantilla pide «${nombre}», que no está en los datos`);
    return escapar(String(valor));
  });
}
