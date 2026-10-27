import sqlite3

# 1. Conectar a la base de datos (si no existe, se crea automáticamente)
conexion = sqlite3.connect("mi_base_de_datos.db")
cursor = conexion.cursor()

# 2. Crear una tabla
cursor.execute("""
CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    edad INTEGER
)
""")

# 3. Insertar un dato
cursor.execute("INSERT INTO usuarios (nombre, edad) VALUES (?, ?)", ("Ana", 25))
conexion.commit()  # Guardar cambios

# 4. Leer los datos
cursor.execute("SELECT * FROM usuarios")
filas = cursor.fetchall()
for fila in filas:
    print(fila)

# 5. Cerrar la conexión
conexion.close()