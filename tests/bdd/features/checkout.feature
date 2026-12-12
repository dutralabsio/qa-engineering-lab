# language: pt
Funcionalidade: Checkout e Políticas de Desconto no PulseCommerce Sandbox
  Como Analista de QA numa equipa Shift-Left
  Quero validar os critérios de aceite de autenticação e descontos
  Para garantir integridade funcional antes de qualquer entrega

  Cenário: Aplicar cupão QA10 num pedido autenticado
    Dado que o utilizador se autentica com "qa.pleno@lab.local" e "Qa@2026!"
    Quando cria um pedido para "Cliente BDD" do produto "PRD-01" com quantidade 1 e cupão "QA10"
    Então o código HTTP da resposta deve ser 201
    E o total final do pedido deve ser 1620

  Cenário: Impedir criação de pedido sem autenticação
    Dado que o utilizador não possui token de sessão
    Quando cria um pedido para "Visitante BDD" do produto "PRD-03" com quantidade 1 e cupão ""
    Então o código HTTP da resposta deve ser 401