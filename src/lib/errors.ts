/** El motivo de un fallo, para enseñarlo detrás de «No se ha guardado: …». */
export const reasonOf = (cause: unknown) => (cause instanceof Error ? cause.message : String(cause));
