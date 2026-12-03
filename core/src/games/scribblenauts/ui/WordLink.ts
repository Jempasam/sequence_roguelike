/** What a link in a text points at: the word of this name. */
export class WordLink {


    constructor(public readonly name: string){}


    public toString(): string {
        return this.name
    }
}
