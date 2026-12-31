import { useMediaQuery } from 'react-responsive';
import { ProjectTag } from '../../../components/ProjectTag';
import EngineeringProjectPage from '../../../components/project/EngineeringProjectPage';
import { makeGenericProject } from '../../../components/project/GenericProjectPage';
import { ProjectBlurb } from '../../ProjectsPage';
import body from './peppers-ghost.md';

export function PeppersGhostProject(props: { onExit: () => void; key: string }) {
    // the exploded model is tall, so it has room to be larger when it's next to the write-up instead of below it
    const isSmallScreen = useMediaQuery({ query: '(max-width: 1000px)' });

    return (
        <EngineeringProjectPage
            title={"Pepper's Ghost Display"}
            image={'/projects/peppers-ghost/banner.jpg'}
            {...props}
            body={body}
            model={{
                src: '/projects/peppers-ghost/assembled.stl',
                explodedSrc: '/projects/peppers-ghost/exploded.stl',
                maxPoints: 300,
                scale: isSmallScreen ? 0.8 : 1.4,
            }}
        />
    );
}

const PeppersGhostData: ProjectBlurb = {
    id: 'peppers-ghost',
    projPage: makeGenericProject(PeppersGhostProject),
    title: "Pepper's Ghost Display",
    image: '/projects/peppers-ghost/banner.jpg',
    blurb: (
        <>
            <p>
                This is a holographic display inspired by <a href='https://github.com/xanderchinxyz/OpenGhost'>this</a>{' '}
                GitHub project. I developed it to learn more about electronics as well as to spice up my desk setup! It
                currently has numerous features, including but not limited to weather, spotify connection, headphone
                status, a chicken from Stardew Valley, and a calendar view. This is intended to be an ongoing project,
                with me adding whatever features I'd like to see on my desk!
            </p>
            <a href='#/projects/peppers-ghost'>View the Project</a>
            {/* <a href='https://github.com/BananasAmIRite/peppers-ghost-display'>View the Project</a> */}
        </>
    ),
    allowReadMore: true,
    tags: [ProjectTag.WORK_IN_PROGRESS, ProjectTag.ELECTRONICS],
};

export default PeppersGhostData;
