namespace Application.Exceptions;

// Exceptions métier levées par la couche Application.
// Le controller les traduit en code HTTP : la couche Application ne connaît pas HTTP,
// mais elle dit clairement quel type d'erreur s'est produit.

/// <summary>La ressource demandée n'existe pas (→ 404).</summary>
public class NotFoundException(string message) : Exception(message);

/// <summary>L'utilisateur est connecté mais n'a pas le droit de faire cette action (→ 403).</summary>
public class ForbiddenException(string message) : Exception(message);

/// <summary>La demande ne respecte pas une règle métier (→ 400).</summary>
public class BusinessRuleException(string message) : Exception(message);
