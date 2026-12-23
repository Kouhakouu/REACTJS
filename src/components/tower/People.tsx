import React from "react";
import styles from "./tower.module.css";

export interface Person {
    name: string;
    image: string;
    /** Thông tin nổi bật: chức danh, trường, giải thưởng */
    facts?: string[];
    description?: string;
}

/** Danh sách người trong cột thông tin: ảnh nhỏ bên trái, tiểu sử bên phải */
const People = ({ people }: { people: Person[] }) => (
    <div className={styles.people}>
        {people.map((person) => (
            <article key={person.name}>
                <img src={person.image} alt="" loading="lazy" />
                <div>
                    <h3>{person.name}</h3>
                    {person.facts?.map((fact) => <p key={fact} className={styles.key}>{fact}</p>)}
                    {person.description && <p>{person.description}</p>}
                </div>
            </article>
        ))}
    </div>
);

export default People;
