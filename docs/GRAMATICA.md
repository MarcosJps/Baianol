# Gramática do baianol# (EBNF)

Notação: `{ x }` = zero ou mais; `[ x ]` = opcional; `|` = alternativa; texto entre aspas = lexema/terminal.
`Term` = `;` ou `num_sabe`.

## Estrutura do programa
```
Programa     = [ "cole" Term ] { Comando } [ "morreu_ai" Term ] ;
               (* "cole" e "morreu_ai" andam juntos: um exige o outro *)
```

## Comandos
```
Comando      = Bloco | Decl Term | FuncaoDecl | Retorno | Se | Enquanto | FacaEnquanto
             | Para | ParaDe | Quebra | Continua | Tentar | Lancar | ExprCmd | ";" ;
Bloco        = "{" { Comando } "}" ;
Decl         = ( "frasco" | "mealheiro" ) Declarador { "," Declarador } ;
Declarador   = ID [ "=" Atribuicao ] ;          (* mealheiro exige "=" *)
FuncaoDecl   = "bora" ID Params Bloco ;
Params       = "(" [ Param { "," Param } ] ")" ;
Param        = ID [ "=" Atribuicao ] ;
Retorno      = "de_ca" [ Atribuicao ] Term ;
Se           = "possa_ser" "(" Atribuicao ")" Comando [ "eu_mesmo_nao" Comando ] ;
Enquanto     = "corropio" "(" Atribuicao ")" Comando ;
FacaEnquanto = "perainda" Comando "corropio" "(" Atribuicao ")" Term ;
Para         = "paletada" "(" [ Decl | Atribuicao ] ";" [ Atribuicao ] ";" [ Atribuicao ] ")" Comando ;
ParaDe       = "paletada" "(" ( "frasco" | "mealheiro" ) ID "de_fulano" Atribuicao ")" Comando ;
Quebra       = "empatar" Term ;
Continua     = "passar_batido" Term ;
Tentar       = "se_armar" Bloco [ "se_lenhar" [ "(" ID ")" ] Bloco ] [ "quando_acaba" Bloco ] ;
               (* pelo menos um entre se_lenhar e quando_acaba *)
Lancar       = "ave_maria" Atribuicao Term ;
ExprCmd      = Atribuicao Term ;
```
`Term` pode ser omitido imediatamente antes de `}`, do fim do arquivo ou de `morreu_ai`.

## Expressões (da menor para a maior precedência)
```
Atribuicao   = Arrow | Condicional [ OpAtrib Atribuicao ] ;       (* alvo: ID ou Membro *)
OpAtrib      = "=" | "+=" | "-=" | "*=" | "/=" | "%=" ;
Arrow        = ( ID | Params ) "=>" ( Bloco | Atribuicao ) ;
Condicional  = Binario [ "?" Atribuicao ":" Atribuicao ] ;
Binario      = Unario { OpBin Unario } ;
               (* ?? < || < && < ==,!=,===,!== < <,>,<=,>= < +,- < *,/,% < ** (assoc. à direita) *)
Unario       = ( "!" | "-" | "+" | "++" | "--" ) Unario | Posfixo ;
Posfixo      = Chamada [ "++" | "--" ] ;
Chamada      = Primario { "." Nome | "[" Atribuicao "]" | "(" [ Args ] ")" } ;
Args         = Atribuicao { "," Atribuicao } ;
Primario     = NUM | TEXTO | TEMPLATE | ID | Literal | "(" Atribuicao ")"
             | Lista | Objeto | FuncaoExpr | Novo | Json ;
Literal      = "com_certeza" | "aonde" | "vazio" | "na_pindaiba" ;
FuncaoExpr   = "bora" [ ID ] Params Bloco ;
Novo         = "criatura" ID { "." Nome } [ "(" [ Args ] ")" ] ;
Lista        = "[" [ Atribuicao { "," Atribuicao } [ "," ] ] "]" ;
Objeto       = "{" [ Prop { "," Prop } [ "," ] ] "}" ;
Prop         = ( ID | TEXTO | NUM ) ":" Atribuicao | ID ;
TEMPLATE     = "`" { caractere | "${" Atribuicao "}" } "`" ;
```
Nomes após `.`: `tope` vira `length` e `picar` vira `push`.

## Subdialeto JSON
```
Json         = "moco" JsonValor ;
JsonValor    = JsonObjeto | JsonLista | TEXTO_ASPAS_DUPLAS | NUM_JSON
             | "com_certeza" | "aonde" | "vazio" ;
JsonObjeto   = "{" [ Par { "," Par } ] "}" ;
Par          = TEXTO_ASPAS_DUPLAS ":" JsonValor ;
JsonLista    = "[" [ JsonValor { "," JsonValor } ] "]" ;
```
Sem vírgula sobrando, sem aspas simples, sem chave sem aspas, sem `na_pindaiba`.
Arquivos `.bjson` contêm um único `JsonValor` e viram JSON puro.

## Léxico
```
ID           = ( letra | "_" | "$" ) { letra | digito | "_" | "$" } ;   (* letras Unicode *)
NUM          = digito+ [ "." digito+ ] [ ("e"|"E") ["+"|"-"] digito+ ] ;
TEXTO        = '"' ... '"' | "'" ... "'" ;
Comentario   = "//" ... fim-de-linha | "/*" ... "*/" | "matracar" ... fim-de-linha ;
```
Lexemas reservados (acentos e maiúsculas ignorados): ver `src/lexemas.js`.
