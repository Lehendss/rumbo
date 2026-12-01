"""Qué lleva cada viaje: el cliente, la carga y el peso.

La carga depende de la ciudad de donde sale el camión (de Paute salen flores, de
Gualaceo calzado) y el peso, de lo que el vehículo puede llevar. Los clientes son
inventados. Lo usan los datos de prueba y el simulador al despachar un viaje.
"""

import random

# Carga útil aproximada de cada tipo de vehículo, en kg.
CAPACITY_KG = {"heavy_truck": 12_000, "light_truck": 5_000, "van": 2_000, "pickup": 1_000}

# Por ciudad de origen: (carga, clientes que la despachan).
GOODS: dict[str, list[tuple[str, list[str]]]] = {
    "Cuenca": [
        ("Cerámica para pisos", ["Pisos del Austro", "Cerámica Tomebamba"]),
        ("Muebles de madera", ["Mueblería El Ejido", "Muebles Yanuncay"]),
        ("Lácteos refrigerados", ["Lácteos Cumbe", "Quesera San Joaquín"]),
        ("Llantas", ["Llantera Totoracocha"]),
        ("Electrodomésticos", ["Hogar Austral"]),
    ],
    "Azogues": [
        ("Cemento en sacos", ["Cementera del Cañar"]),
        ("Sombreros de paja toquilla", ["Toquillas Azogues"]),
    ],
    "Paute": [
        ("Rosas de exportación", ["Flores de Paute", "Rosas del Collay"]),
        ("Frutas de valle", ["Frutícola Paute"]),
    ],
    "Gualaceo": [
        ("Calzado", ["Calzado Gualaceo", "Zapatería Santa Bárbara"]),
        ("Artesanías y tejidos", ["Tejidos del Oriente Azuayo"]),
    ],
    "Guayaquil": [
        ("Víveres", ["Distribuidora Santa Ana", "Comercial Las Peñas"]),
        ("Insumos importados", ["Importadora Puerto Nuevo"]),
        ("Repuestos automotrices", ["Repuestos del Guayas"]),
        ("Productos de limpieza", ["Distribuidora Santa Ana"]),
    ],
    "Machala": [
        ("Banano de exportación", ["Bananera El Oro", "Frutera Puerto Bolívar"]),
        ("Cartón para banano", ["Cartonera del Pacífico"]),
        ("Camarón congelado", ["Acuícola Jambelí"]),
    ],
    "Loja": [
        ("Café de altura", ["Cafetalera Vilcabamba"]),
        ("Panela", ["Panelera Catamayo"]),
    ],
}


def pick_cargo(rng: random.Random, origin: str, vehicle_type: str) -> tuple[str, str, int]:
    """(cliente, carga, peso en kg) para un viaje que sale de origin."""
    cargo, clients = rng.choice(GOODS.get(origin, GOODS["Cuenca"]))
    capacity = CAPACITY_KG.get(vehicle_type, CAPACITY_KG["light_truck"])
    weight = round(capacity * rng.uniform(0.45, 0.95) / 50) * 50
    return rng.choice(clients), cargo, weight
