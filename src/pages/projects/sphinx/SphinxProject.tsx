import { ProjectTag } from '../../../components/ProjectTag';
import EngineeringProjectPage from '../../../components/project/EngineeringProjectPage';
import { makeGenericProject } from '../../../components/project/GenericProjectPage';
import { ProjectBlurb } from '../../ProjectsPage';
import body from './sphinx.md';

export function SphinxProject(props: { onExit: () => void; key: string }) {
    return (
        <EngineeringProjectPage
            title={'Sphinx'}
            image={'/projects/sphinx/sphinx.jpg'}
            {...props}
            body={body}
            model={{ src: '/projects/sphinx/sphinx.stl', upAxis: 'y', maxPoints: 300 }}
        />
    );
}

const SphinxData: ProjectBlurb = {
    id: 'sphinx',
    title: 'Sphinx',

    image: '/projects/sphinx/sphinx.jpg',
    blurb: (
        <>
            <p>
                As part of MIT Rocket Team, I developed the controls algorithms and the primary flight software for a vertical-takeoff vertical-landing propeller-powered lander, Sphinx. It is capable of propelling itself and controllably hovering with a set of contra-rotating propellers on a 10-degree gimbal while autonomously navigating using an onboard GPS module. 
            </p>
            <a href='#/projects/sphinx'>View the Project</a>
            {/* <a href='https://github.com/MIT-Rocket-Team/LPC_Sphinx-FSW'>View the Project</a> */}
            {/* <a href='https://github.com/BananasAmIRite/'>See more of Rocket Team</a> */}
        </>
    ),
    projPage: makeGenericProject(SphinxProject),
    allowReadMore: true,
    tags: [ProjectTag.WORK_IN_PROGRESS, ProjectTag.CONTROLS],
};

export default SphinxData;
